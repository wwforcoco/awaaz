/**
 * Awaaz V1 text-translation API — same RunPod endpoint as transcription.
 *
 *   POST /api/translate   { text, source, target, mode? }
 *                         supported pairs (V1): en<->ur
 *                         mode: "sync" (default) | "async" (long texts)
 *
 * Auth: Authorization: Bearer <AWAAZ_API_KEY>   (worker secret)
 * Poll async jobs via GET /api/transcribe?job_id=... — the poll route is
 * job-type-agnostic (it proxies RunPod /status and returns the raw output).
 *
 * GPU handler returns { translated_text, source, target, pair, sentences,
 * device, attribution } — we proxy that contract untouched. Attribution
 * travels to the client for license compliance.
 */

import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

type EnvBag = Record<string, string | undefined>;

const LANG_ALIASES: Record<string, string> = {
    english: "en", eng: "en",
    urdu: "ur", urd: "ur",
};

function env(): EnvBag {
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
    if (!expected) return false;
    const header = req.headers.get("authorization") ?? "";
    return header === `Bearer ${expected}`;
}

function normalizeLang(code: unknown): string {
    const c = typeof code === "string" ? code.trim().toLowerCase() : "";
    return LANG_ALIASES[c] ?? c;
}

export async function POST(req: NextRequest) {
    if (!checkAuth(req)) {
        return err("unauthorized: send 'Authorization: Bearer <your-awaaz-api-key>'", 401);
    }

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return err("text is required", 400);
    if (text.length > 10000) {
        return err("text exceeds 10000 characters (V1 limit); split the job", 400);
    }

    const source = normalizeLang(body.source);
    const target = normalizeLang(body.target);
    if (!source || !target) {
        return err("source and target language codes are required (e.g. 'en', 'ur')", 400);
    }
    if (source === target) {
        return err("source and target must be different languages", 400);
    }

    const e = env();
    let base: string;
    try {
        base = runpodBase(e);
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    const input: Record<string, unknown> = { text, source, target };
    const async = body.mode === "async";

    try {
        const rpResp = await fetch(`${base}${async ? "/run" : "/runsync"}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${e.RUNPOD_API_KEY ?? ""}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ input }),
        });

        if (rpResp.status === 401 || rpResp.status === 403) {
            return err("upstream auth failed: RunPod rejected the configured RUNPOD_API_KEY", 502);
        }
        if (!rpResp.ok) {
            const upstream = await rpResp.text().catch(() => "");
            return err(
                `RunPod returned HTTP ${rpResp.status}`,
                502,
                upstream ? { upstream: upstream.slice(0, 400) } : {},
            );
        }

        const data = (await rpResp.json()) as {
            id?: string;
            status?: string;
            output?: { error?: string } & Record<string, unknown>;
            error?: unknown;
        };

        if (data.output?.error) {
            return err(`translation failed: ${data.output.error}`, 502);
        }
        if (data.error) {
            return err(`RunPod job failed: ${String(data.error)}`, 502);
        }

        if (async || (data.status && data.status !== "COMPLETED")) {
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}` : undefined,
            });
        }

        return json({ ...data.output, job_id: data.id });
    } catch (exc) {
        return err(`translation request failed: ${(exc as Error).message}`, 502);
    }
}
