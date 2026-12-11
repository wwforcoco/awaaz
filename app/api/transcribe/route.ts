/**
 * Awaaz V1 transcription API — the only server route that touches RunPod.
 *
 *   POST /api/transcribe        { audio_url, language?, word_timestamps?, mode? }
 *                               mode: "sync" (default, short clips, blocks up to
 *                               ~85s) | "async" (hour-long audio, returns job_id)
 *   GET  /api/transcribe?job_id=...   poll an async job
 *
 * Auth:  Authorization: Bearer <AWAAZ_API_KEY>   (worker secret)
 * Secrets used: AWAAZ_API_KEY, RUNPOD_API_KEY, RUNPOD_ENDPOINT_ID
 *
 * The GPU handler (backend/p2-transcribe/handler.py) downloads the audio itself
 * and returns { text, language, duration, rtfx, segments, attribution } — we
 * proxy that contract untouched. Attribution travels to the client for
 * license compliance.
 */

import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

type EnvBag = Record<string, string | undefined>;

function env(): EnvBag {
    // Inside the Cloudflare worker, bindings live on getCloudflareContext().env;
    // outside (plain `next dev` without wrangler) fall back to process.env.
    try {
        return getCloudflareContext().env as unknown as EnvBag;
    } catch {
        return process.env as unknown as EnvBag;
    }
}

function json(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
}

function err(message: string, status: number, extra: Record<string, unknown> = {}) {
    return json({ error: message, ...extra }, status);
}

function runpodBase(e: EnvBag) {
    const endpointId = e.RUNPOD_ENDPOINT_ID;
    if (!endpointId) throw new Error("RUNPOD_ENDPOINT_ID secret is not set on this worker");
    return `https://api.runpod.ai/v2/${endpointId}`;
}

function checkAuth(req: NextRequest): boolean {
    const e = env();
    const expected = e.AWAAZ_API_KEY;
    if (!expected) return false; // no key provisioned -> refuse everything
    const header = req.headers.get("authorization") ?? "";
    return header === `Bearer ${expected}`;
}

function jobInputFrom(body: Record<string, unknown>) {
    const input: Record<string, unknown> = { audio_url: body.audio_url };
    if (typeof body.language === "string" && body.language.trim()) {
        input.language = body.language.trim();
    }
    if (typeof body.word_timestamps === "boolean") {
        input.word_timestamps = body.word_timestamps;
    }
    // Whisper task: "transcribe" (default) or "translate" (speech -> English text)
    if (body.task === "translate" || body.task === "transcribe") {
        input.task = body.task;
    }
    return input;
}

export async function POST(req: NextRequest) {
    if (!checkAuth(req)) {
        return err(
            "unauthorized: send 'Authorization: Bearer <your-awaaz-api-key>'",
            401,
        );
    }

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    const audioUrl = typeof body.audio_url === "string" ? body.audio_url.trim() : "";
    if (!audioUrl) {
        return err("audio_url is required (publicly reachable audio/video URL)", 400);
    }
    try {
        const u = new URL(audioUrl);
        if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("bad scheme");
    } catch {
        return err("audio_url must be a valid http(s) URL", 400);
    }

    const e = env();
    let base: string;
    try {
        base = runpodBase(e);
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    const headers: Record<string, string> = {
        Authorization: `Bearer ${e.RUNPOD_API_KEY ?? ""}`,
        "Content-Type": "application/json",
    };
    const payload = JSON.stringify({ input: jobInputFrom(body) });
    const async = body.mode === "async";

    try {
        const rpResp = await fetch(`${base}${async ? "/run" : "/runsync"}`, {
            method: "POST",
            headers,
            body: payload,
        });

        if (rpResp.status === 401 || rpResp.status === 403) {
            return err("upstream auth failed: RunPod rejected the configured RUNPOD_API_KEY", 502);
        }
        if (!rpResp.ok) {
            const text = await rpResp.text().catch(() => "");
            return err(
                `RunPod returned HTTP ${rpResp.status}`,
                502,
                text ? { upstream: text.slice(0, 400) } : {},
            );
        }

        const data = (await rpResp.json()) as {
            id?: string;
            status?: string;
            output?: { error?: string } & Record<string, unknown>;
            error?: unknown;
        };

        // RunPod-level errors surfaced by the handler itself
        if (data.output?.error) {
            return err(`transcription failed: ${data.output.error}`, 502);
        }
        // RunPod-level job failure (e.g. worker crashed / old handler rejected input)
        if (data.error) {
            return err(`RunPod job failed: ${String(data.error)}`, 502);
        }

        if (async || (data.status && data.status !== "COMPLETED")) {
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id
                    ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}`
                    : undefined,
            });
        }

        return json({
            ...data.output,
            job_id: data.id,
        });
    } catch (exc) {
        return err(`transcription request failed: ${(exc as Error).message}`, 502);
    }
}

export async function GET(req: NextRequest) {
    if (!checkAuth(req)) {
        return err(
            "unauthorized: send 'Authorization: Bearer <your-awaaz-api-key>'",
            401,
        );
    }

    const jobId = req.nextUrl.searchParams.get("job_id")?.trim();
    if (!jobId) {
        return err("job_id query parameter is required", 400);
    }

    const e = env();
    let base: string;
    try {
        base = runpodBase(e);
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    try {
        const rpResp = await fetch(`${base}/status/${encodeURIComponent(jobId)}`, {
            headers: { Authorization: `Bearer ${e.RUNPOD_API_KEY ?? ""}` },
        });
        if (!rpResp.ok) {
            return err(`RunPod returned HTTP ${rpResp.status} for job ${jobId}`, 502);
        }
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

        return json({ ...data.output, job_id: data.id, status: data.status });
    } catch (exc) {
        return err(`status request failed: ${(exc as Error).message}`, 502);
    }
}
