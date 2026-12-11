/**
 * Awaaz V2 transcription API.
 *
 *   POST /api/transcribe        { audio_url } | { audio_base64 },
 *                                language?, word_timestamps?, task?, mode?
 *                                mode: "sync" (default) | "async"
 *                                task: "transcribe" (default) | "translate" (speech->English)
 *   GET  /api/transcribe?job_id=...   poll an async job (any type)
 *
 * Auth:  Authorization: Bearer <customer awaaz_sk_... key>  (looked up in KV)
 * Metering: transcribe bills minutes (audio duration/60) — sync on response,
 *           async on poll COMPLETED (pending record + jobId dedup).
 *           speech->English (task=translate) still bills minutes.
 */

import { NextRequest } from "next/server";
import { authCustomer, json, err, runpodBase, runpodHeaders, meterUsage, putPending, settlePending, getMonthUsage, checkQuota } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Workers request body cap is 100MB; base64 inflates ~33% so cap raw audio at ~25MB
// to stay safe and fast. Long audio should use audio_url + async.
const MAX_BASE64_BYTES = 35_000_000; // ~25MB raw after base64 decode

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
            if (data.id) await putPending(data.id, { keyId: row!.id, type: "transcribe" });
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}` : undefined,
            });
        }

        // sync COMPLETED — bill now
        const duration = typeof data.output?.duration === "number" ? data.output.duration : 0;
        if (duration > 0) await meterUsage(row!.id, { minutes: duration / 60 }, data.id);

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
            return json({
                job_id: data.id,
                status: data.status === "COMPLETED" ? "FAILED" : data.status,
                error: data.output?.error ?? String(data.error),
            });
        }

        // settle pending meter exactly once on COMPLETED
        if (data.status === "COMPLETED" && data.output) {
            await settlePending(jobId, data.output);
        }

        return json({ ...data.output, job_id: data.id, status: data.status });
    } catch (exc) {
        return err(`status request failed: ${(exc as Error).message}`, 502);
    }
}
