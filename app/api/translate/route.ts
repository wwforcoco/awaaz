/**
 * Awaaz V2/V4 text-translation API — MADLAD-400 (45 curated languages, 400+ in
 * the model) with OPUS-MT en<->ur fallback on the same RunPod endpoint.
 *
 *   POST /api/translate   { text, source, target, mode? }
 *                         supported languages: SUPPORTED_LANGS below (en, ur,
 *                         hi, bn, ar, es, fr, de, zh, ja, ...)
 *                         mode: "sync" (default) | "async"
 *
 * Auth:  Authorization: Bearer <customer awaaz_sk_... key>  (looked up in KV)
 * Rate limit: fixed-window per-minute counter (key's rate_limit_per_min) —
 *             429 + Retry-After when exceeded.
 * Metering: bills characters (source text length) — sync on response, async on
 *           poll COMPLETED via a pending record.
 * Poll async jobs via GET /api/transcribe?job_id=... (shared poll route).
 */

import { NextRequest } from "next/server";
import { authCustomer, json, err, runpodBase, runpodHeaders, meterUsage, putPending, getMonthUsage, checkQuota, checkRateLimit, recordJob, putJobResult, waitUntilSafe } from "@/lib/auth";
import { maybeQuotaAlert } from "@/lib/quota-alert";

export const dynamic = "force-dynamic";

// Must stay in sync with MADLAD_LANGS in backend/p2-transcribe/handler.py.
const SUPPORTED_LANGS = new Set([
    "en", "ur", "hi", "pa", "bn", "ta", "te", "ml", "kn", "mr", "gu", "si", "ne", "fa", "ps", "ar", "he", "tr",
    "ru", "uk", "de", "fr", "es", "pt", "it", "nl", "pl", "sv", "da", "fi", "no", "el", "hu", "ro", "cs", "sk",
    "bg", "sr", "hr", "bs", "sl", "mk", "id", "ms", "th", "vi", "zh", "ja", "ko", "sw",
]);

const LANG_ALIASES: Record<string, string> = {
    english: "en", eng: "en",
    urdu: "ur", urd: "ur",
    hindi: "hi", punjabi: "pa", bengali: "bn", bangla: "bn",
    tamil: "ta", telugu: "te", malayalam: "ml", kannada: "kn",
    marathi: "mr", gujarati: "gu", sinhala: "si", nepali: "ne",
    farsi: "fa", persian: "fa", pashto: "ps", arabic: "ar",
    spanish: "es", french: "fr", german: "de", chinese: "zh",
    japanese: "ja", korean: "ko", russian: "ru", portuguese: "pt",
    italian: "it", turkish: "tr", thai: "th", vietnamese: "vi",
    indonesian: "id", malay: "ms", dutch: "nl",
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

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return err("text is required", 400);
    if (text.length > 10000) return err("text exceeds 10000 characters (V1 limit); split the job", 400);

    const source = normalizeLang(body.source);
    const target = normalizeLang(body.target);
    if (!source || !target) return err("source and target language codes are required (e.g. 'en', 'ur')", 400);
    if (source === target) return err("source and target must be different languages", 400);
    if (!SUPPORTED_LANGS.has(source) || !SUPPORTED_LANGS.has(target)) {
        return err(
            `unsupported language (${source} or ${target}). Supported: ${[...SUPPORTED_LANGS].join(", ")}`,
            400,
        );
    }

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
            if (data.id) {
                await putPending(data.id, { keyId: row!.id, type: "translate", chars: text.length });
                await recordJob(row!.id, {
                    job_id: data.id,
                    kind: "translate",
                    mode: "async",
                    status: data.status ?? "IN_QUEUE",
                    chars: text.length,
                    created_at: Date.now(),
                });
            }
            return json({
                job_id: data.id,
                status: data.status ?? (async ? "IN_QUEUE" : "UNKNOWN"),
                poll: data.id ? `/api/transcribe?job_id=${encodeURIComponent(data.id)}` : undefined,
            });
        }

        // sync COMPLETED — bill chars now + snapshot result for the dashboard job history
        await meterUsage(row!.id, { chars: text.length }, data.id);
        if (data.id) {
            await putJobResult(data.id, { status: "COMPLETED", output: data.output ?? {} });
            await recordJob(row!.id, {
                job_id: data.id,
                kind: "translate",
                mode: "sync",
                status: "COMPLETED",
                chars: text.length,
                created_at: Date.now(),
                done_at: Date.now(),
            });
            waitUntilSafe(maybeQuotaAlert(row!.id));
        }
        return json({ ...data.output, job_id: data.id });
    } catch (exc) {
        return err(`translation request failed: ${(exc as Error).message}`, 502);
    }
}
