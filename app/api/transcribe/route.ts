/**
 * Awaaz V2/V5 transcription API.
 *
 *   POST /api/transcribe        { audio_url } | { audio_base64 },
 *                                language?, word_timestamps?, task?, mode?,
 *                                callback_url?   (async only)
 *                                mode: "sync" (default) | "async"
 *                                task: "transcribe" (default) | "translate" (speech->English)
 *   GET  /api/transcribe?job_id=...   poll an async job (any type)
 *
 * Auth:  Authorization: Bearer <customer awaaz_sk_... key>  (looked up in KV)
 * Rate limit: fixed-window per-minute counter (key's rate_limit_per_min) —
 *             429 + Retry-After when exceeded.
 * Metering: transcribe bills minutes (audio duration/60) — sync on response,
 *           async on poll COMPLETED (pending record + jobId dedup).
 *           speech->English (task=translate) still bills minutes.
 * Callbacks: async jobs may pass callback_url — when the job completes we POST
 *            {job_id, status, text, ...} JSON to it (10s timeout, delivered
 *            once). Short jobs (~<30s, typical) are delivered by a background
 *            watcher right after submit; longer ones are delivered on the
 *            customer's first status poll.
 */

import { NextRequest } from "next/server";
import {
    authCustomer, json, err, runpodBase, runpodHeaders, meterUsage,
    putPending, settlePending, dropPending, getMonthUsage, checkQuota,
    checkRateLimit, claimCallbackDelivery, recordJob, markJobDone,
    putJobResult, waitUntilSafe,
} from "@/lib/auth";
import { maybeQuotaAlert } from "@/lib/quota-alert";

export const dynamic = "force-dynamic";

// Workers request body cap is 100MB; base64 inflates ~33% so cap raw audio at ~25MB
// to stay safe and fast. Long audio should use audio_url + async.
const MAX_BASE64_BYTES = 35_000_000; // ~25MB raw after base64 decode

const CALLBACK_TIMEOUT_MS = 10_000;
const WATCHER_POLLS = 7;          // ~6s + 6x4s ≈ 30s of background polling
const WATCHER_FIRST_DELAY_MS = 6_000;

function validCallbackUrl(v: unknown): string | null {
    if (typeof v !== "string") return null;
    const s = v.trim();
    if (!s || s.length > 2000) return null;
    try {
        const u = new URL(s);
        if (u.protocol !== "https:" && u.protocol !== "http:") return null;
        return s;
    } catch {
        return null;
    }
}

/** POST the job result to the customer's callback URL exactly once. */
async function deliverCallback(
    jobId: string,
    callbackUrl: string,
    status: string,
    output: Record<string, unknown>,
): Promise<"sent" | "failed"> {
    if (!(await claimCallbackDelivery(jobId))) return "sent"; // another path already delivered
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CALLBACK_TIMEOUT_MS);
    try {
        await fetch(callbackUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "User-Agent": "awaaz-webhook/1.0" },
            body: JSON.stringify({ job_id: jobId, status, ...output }),
            signal: ctrl.signal,
        });
        return "sent"; // any HTTP response counts as delivered (2xx-5xx)
    } catch {
        return "failed";
    } finally {
        clearTimeout(timer);
    }
}

/** Background watcher: poll RunPod for ~30s; settle + callback + job history when done. */
async function watchAndDeliver(jobId: string, callbackUrl: string): Promise<void> {
    let base: string;
    try {
        base = runpodBase();
    } catch {
        return; // worker misconfigured — customer poll path will settle
    }
    for (let i = 0; i < WATCHER_POLLS; i++) {
        await new Promise((r) => setTimeout(r, i === 0 ? WATCHER_FIRST_DELAY_MS : 4_000));
        try {
            const resp = await fetch(`${base}/status/${encodeURIComponent(jobId)}`, {
                headers: { Authorization: runpodHeaders().Authorization },
            });
            if (!resp.ok) continue;
            const data = (await resp.json()) as { status?: string; output?: Record<string, unknown> };
            if (data.status === "COMPLETED") {
                const pending = await settlePending(jobId, data.output ?? {});
                if (pending) {
                    const duration = typeof data.output?.duration === "number" ? data.output.duration : 0;
                    await markJobDone(pending.keyId, jobId, {
                        status: "COMPLETED",
                        kind: pending.type,
                        mode: "async",
                        minutes: pending.type === "transcribe" && duration > 0 ? duration / 60 : undefined,
                        chars: pending.type === "translate" ? pending.chars : undefined,
                    });
                    await putJobResult(jobId, { status: "COMPLETED", output: data.output ?? {} });
                    waitUntilSafe(maybeQuotaAlert(pending.keyId));
                }
                if (pending?.callback) {
                    await deliverCallback(jobId, pending.callback, "COMPLETED", data.output ?? {});
                }
                return;
            }
            if (data.status === "FAILED" || data.status === "CANCELLED" || data.status === "TIMED_OUT") {
                const pending = await dropPending(jobId);
                if (pending) {
                    await markJobDone(pending.keyId, jobId, {
                        status: "FAILED",
                        kind: pending.type,
                        mode: "async",
                        error: "job ended without output",
                    });
                }
                if (pending?.callback) {
                    await deliverCallback(jobId, pending.callback, data.status, { error: "job ended without output" });
                }
                return;
            }
        } catch {
            /* transient — retry next tick */
        }
    }
    // still running after ~30s: customer's poll (or a later poll) settles it
}

function buildInput(body: Record<string, unknown>): Record<string, unknown> {
    const input: Record<string, unknown> = {};
    if (typeof body.audio_url === "string" && body.audio_url.trim()) {
        input.audio_url = body.audio_url.trim();
    } else if (typeof body.audio_base64 === "string" && body.audio_base64.trim()) {
        input.audio_base64 = body.audio_base64;
        if (typeof body.filename === "string" && body.filename.trim()) {
            input.filename = body.filename.trim();
        }
    }
    if (typeof body.language === "string" && body.language.trim()) {
        input.language = body.language.trim();
    }
    if (typeof body.word_timestamps === "boolean") {
        input.word_timestamps = body.word_timestamps;
    }
    if (body.task === "translate" || body.task === "transcribe") {
        input.task = body.task;
    }
    return input;
}

export async function POST(req: NextRequest) {
    const { row, response } = await authCustomer(req);
    if (response) return response;

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    // per-minute burst protection (before any upstream spend)
    const rl = await checkRateLimit(row!.id, row!.rate_limit_per_min);
    if (!rl.ok) {
        return err(
            `rate limit exceeded (${row!.rate_limit_per_min} requests/min) — retry in ${rl.retryAfter}s`,
            429,
            { retry_after: rl.retryAfter },
            { "Retry-After": String(rl.retryAfter) },
        );
    }

    const input = buildInput(body);
    const hasUrl = typeof input.audio_url === "string";
    const hasB64 = typeof input.audio_base64 === "string";
    if (!hasUrl && !hasB64) {
        return err("audio_url or audio_base64 is required", 400);
    }
    if (hasUrl) {
        try {
            const u = new URL(input.audio_url as string);
            if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("bad scheme");
        } catch {
            return err("audio_url must be a valid http(s) URL", 400);
        }
    }
    if (hasB64) {
        const b64 = input.audio_base64 as string;
        if (b64.length > MAX_BASE64_BYTES) {
            return err("uploaded file too large for inline upload (cap ~25MB). Use audio_url + async for long audio.", 413);
        }
        if (!/^[A-Za-z0-9+/\n\r]+=*$/.test(b64)) {
            return err("audio_base64 is not valid base64", 400);
        }
    }

    const requestedCallback = validCallbackUrl(body.callback_url);
    if (body.callback_url && !requestedCallback) {
        return err("callback_url must be a valid http(s) URL (max 2000 chars)", 400);
    }
    // request parameter wins; otherwise fall back to the key's saved default
    const callbackUrl = requestedCallback ?? (row!.default_callback_url || null);

    // Quota precheck (we don't know duration yet for audio — just block if already over)
    const used = await getMonthUsage(row!.id);
    const q = checkQuota(row!, used, {});
    if (!q.ok) return err(q.reason!, 402);

    let base: string;
    try {
        base = runpodBase();
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    const async = body.mode === "async";
    const payload = JSON.stringify({ input });

    try {
        const rpResp = await fetch(`${base}${async ? "/run" : "/runsync"}`, {
            method: "POST",
            headers: runpodHeaders(),
            body: payload,
        });

        if (rpResp.status === 401 || rpResp.status === 403) {
            return err("upstream auth failed: RunPod rejected the configured RUNPOD_API_KEY", 502);
        }
        if (!rpResp.ok) {
            const text = await rpResp.text().catch(() => "");
            return err(`RunPod returned HTTP ${rpResp.status}`, 502, text ? { upstream: text.slice(0, 400) } : {});
        }

        const data = (await rpResp.json()) as {
            id?: string;
            status?: string;
            output?: { error?: string; duration?: number } & Record<string, unknown>;
            error?: unknown;
        };

        if (data.output?.error) return err(`transcription failed: ${data.output.error}`, 502);
        if (data.error) return err(`RunPod job failed: ${String(data.error)}`, 502);

        if (async || (data.status && data.status !== "COMPLETED")) {
            // stash pending meter — billed on poll COMPLETED
            if (data.id) {
                await putPending(data.id, { keyId: row!.id, type: "transcribe", callback: callbackUrl ?? undefined });
                await recordJob(row!.id, {
                    job_id: data.id,
                    kind: "transcribe",
                    mode: "async",
                    status: data.status ?? "IN_QUEUE",
                    created_at: Date.now(),
                });
                if (callbackUrl) waitUntilSafe(watchAndDeliver(data.id, callbackUrl));
            }
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}` : undefined,
                callback: callbackUrl ?? undefined,
            });
        }

        // sync COMPLETED — bill now + snapshot result for the dashboard job history
        const duration = typeof data.output?.duration === "number" ? data.output.duration : 0;
        if (duration > 0) await meterUsage(row!.id, { minutes: duration / 60 }, data.id);
        if (data.id) {
            await putJobResult(data.id, { status: "COMPLETED", output: data.output ?? {} });
            await recordJob(row!.id, {
                job_id: data.id,
                kind: "transcribe",
                mode: "sync",
                status: "COMPLETED",
                minutes: duration > 0 ? duration / 60 : undefined,
                created_at: Date.now(),
                done_at: Date.now(),
            });
            waitUntilSafe(maybeQuotaAlert(row!.id));
        }

        return json({ ...data.output, job_id: data.id });
    } catch (exc) {
        return err(`transcription request failed: ${(exc as Error).message}`, 502);
    }
}

export async function GET(req: NextRequest) {
    const { response } = await authCustomer(req);
    if (response) return response;

    const jobId = req.nextUrl.searchParams.get("job_id")?.trim();
    if (!jobId) return err("job_id query parameter is required", 400);

    let base: string;
    try {
        base = runpodBase();
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    try {
        const rpResp = await fetch(`${base}/status/${encodeURIComponent(jobId)}`, {
            headers: { Authorization: runpodHeaders().Authorization },
        });
        if (!rpResp.ok) return err(`RunPod returned HTTP ${rpResp.status} for job ${jobId}`, 502);
        const data = (await rpResp.json()) as {
            id?: string;
            status?: string;
            output?: { error?: string } & Record<string, unknown>;
            error?: unknown;
        };

        if (data.output?.error || data.error) {
            // drop the pending meter without billing; still fire the callback
            const dropped = await dropPending(jobId);
            let callbackDelivery: string | undefined;
            if (dropped) {
                await markJobDone(dropped.keyId, jobId, {
                    status: "FAILED",
                    kind: dropped.type,
                    mode: "async",
                    error: data.output?.error ?? String(data.error),
                });
            }
            if (dropped?.callback) {
                callbackDelivery = await deliverCallback(jobId, dropped.callback, data.status === "COMPLETED" ? "FAILED" : (data.status ?? "FAILED"), {
                    error: data.output?.error ?? String(data.error),
                });
            }
            return json({
                job_id: data.id,
                status: data.status === "COMPLETED" ? "FAILED" : data.status,
                error: data.output?.error ?? String(data.error),
                callback_delivery: callbackDelivery,
            });
        }

        let callbackDelivery: string | undefined;
        // settle pending meter exactly once on COMPLETED
        if (data.status === "COMPLETED" && data.output) {
            const pending = await settlePending(jobId, data.output);
            if (pending) {
                const duration = typeof data.output.duration === "number" ? data.output.duration : 0;
                await markJobDone(pending.keyId, jobId, {
                    status: "COMPLETED",
                    kind: pending.type,
                    mode: "async",
                    minutes: pending.type === "transcribe" && duration > 0 ? duration / 60 : undefined,
                    chars: pending.type === "translate" ? pending.chars : undefined,
                });
                await putJobResult(jobId, { status: "COMPLETED", output: data.output });
                waitUntilSafe(maybeQuotaAlert(pending.keyId));
            }
            if (pending?.callback) {
                callbackDelivery = await deliverCallback(jobId, pending.callback, "COMPLETED", data.output);
            }
        }

        return json({
            ...data.output,
            job_id: data.id,
            status: data.status,
            ...(callbackDelivery ? { callback_delivery: callbackDelivery } : {}),
        });
    } catch (exc) {
        return err(`status request failed: ${(exc as Error).message}`, 502);
    }
}
