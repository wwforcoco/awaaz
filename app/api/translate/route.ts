/**
 * Awaaz V2 text-translation API — en<->ur (same RunPod endpoint as transcription).
 *
 *   POST /api/translate   { text, source, target, mode? }
 *                         supported pairs (V1): en<->ur
 *                         mode: "sync" (default) | "async"
 *
 * Auth:  Authorization: Bearer <customer awaaz_sk_... key>  (looked up in KV)
 * Metering: bills characters (source text length) — sync on response, async on
 *           poll COMPLETED via a pending record.
 * Poll async jobs via GET /api/transcribe?job_id=... (shared poll route).
 */

import { NextRequest } from "next/server";
import { authCustomer, json, err, runpodBase, runpodHeaders, meterUsage, putPending, getMonthUsage, checkQuota } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LANG_ALIASES: Record<string, string> = {
    english: "en", eng: "en",
    urdu: "ur", urd: "ur",
};

function normalizeLang(code: unknown): string {
    const c = typeof code === "string" ? code.trim().toLowerCase() : "";
    return LANG_ALIASES[c] ?? c;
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

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return err("text is required", 400);
    if (text.length > 10000) return err("text exceeds 10000 characters (V1 limit); split the job", 400);

    const source = normalizeLang(body.source);
    const target = normalizeLang(body.target);
    if (!source || !target) return err("source and target language codes are required (e.g. 'en', 'ur')", 400);
    if (source === target) return err("source and target must be different languages", 400);

    // quota precheck on chars
    const used = await getMonthUsage(row!.id);
    const q = checkQuota(row!, used, { chars: text.length });
    if (!q.ok) return err(q.reason!, 402);

    let base: string;
    try {
        base = runpodBase();
    } catch (exc) {
        return err(`${(exc as Error).message}`, 503);
    }

    const input: Record<string, unknown> = { text, source, target };
    const async = body.mode === "async";

    try {
        const rpResp = await fetch(`${base}${async ? "/run" : "/runsync"}`, {
            method: "POST",
            headers: runpodHeaders(),
            body: JSON.stringify({ input }),
        });

        if (rpResp.status === 401 || rpResp.status === 403) {
            return err("upstream auth failed: RunPod rejected the configured RUNPOD_API_KEY", 502);
        }
        if (!rpResp.ok) {
            const upstream = await rpResp.text().catch(() => "");
            return err(`RunPod returned HTTP ${rpResp.status}`, 502, upstream ? { upstream: upstream.slice(0, 400) } : {});
        }

        const data = (await rpResp.json()) as {
            id?: string;
            status?: string;
            output?: { error?: string; translated_text?: string } & Record<string, unknown>;
            error?: unknown;
        };

        if (data.output?.error) return err(`translation failed: ${data.output.error}`, 502);
        if (data.error) return err(`RunPod job failed: ${String(data.error)}`, 502);

        if (async || (data.status && data.status !== "COMPLETED")) {
            if (data.id) await putPending(data.id, { keyId: row!.id, type: "translate", chars: text.length });
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}` : undefined,
            });
        }

        // sync COMPLETED — bill chars now
        await meterUsage(row!.id, { chars: text.length }, data.id);
        return json({ ...data.output, job_id: data.id });
    } catch (exc) {
        return err(`translation request failed: ${(exc as Error).message}`, 502);
    }
}
