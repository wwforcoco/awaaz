/**
 * Awaaz V2 auth + usage metering — shared by all /api routes.
 *
 * Customer keys live in Cloudflare KV (namespace binding `KEYS`):
 *   k:<sha256(token)>     -> JSON KeyRow            (auth lookup, hot path)
 *   id:<uuid>             -> sha256(token)           (admin index for revoke)
 *
 * Usage lives in KV (namespace binding `USAGE`):
 *   u:<keyId>:<YYYY-MM>   -> JSON UsageBucket        (monthly rollup)
 *   j:<jobId>             -> "1", TTL 7d             (dedup so async polls
 *                                                       don't double-meter)
 *   pending:<jobId>       -> JSON {keyId,type,chars} (async job metered on
 *                                                       poll COMPLETED, not at
 *                                                       submit — fair billing)
 *
 * Admin operations (create/list/revoke keys) are guarded by a separate
 * AWAAZ_ADMIN_KEY worker secret, never exposed to customers.
 */

import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export type KeyRow = {
    id: string;
    key_prefix: string;
    label: string;
    plan: string;
    status: "active" | "revoked";
    created_at: number;
    rate_limit_per_min: number;
    monthly_minutes_quota: number;
    monthly_chars_quota: number;
};

export type UsageBucket = {
    minutes: number;
    chars: number;
    requests: number;
    cost_cents: number;
};

type KvListResult = {
    keys: { name: string }[];
    list_complete: boolean;
    cursor?: string;
};

type KvLike = {
    get(key: string, options?: unknown): Promise<string | null>;
    put(key: string, value: string, options?: unknown): Promise<void>;
    list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<KvListResult>;
    delete(key: string): Promise<void>;
};

type EnvBag = {
    KEYS?: KvLike;
    USAGE?: KvLike;
    AWAAZ_ADMIN_KEY?: string;
    RUNPOD_API_KEY?: string;
    RUNPOD_ENDPOINT_ID?: string;
};

export function env(): EnvBag {
    try {
        return getCloudflareContext().env as unknown as EnvBag;
    } catch {
        return process.env as unknown as EnvBag;
    }
}

export function json(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
}

export function err(message: string, status: number, extra: Record<string, unknown> = {}) {
    return json({ error: message, ...extra }, status);
}

export async function sha256(s: string): Promise<string> {
    const data = new TextEncoder().encode(s);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}

export function bearerToken(req: Request): string {
    const h = req.headers.get("authorization") ?? "";
    return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}

/** Look up a customer Bearer token in KV; returns the row only if active. */
export async function getKeyRow(token: string): Promise<KeyRow | null> {
    const ns = env().KEYS;
    if (!token || !ns) return null;
    const hash = await sha256(token);
    const raw = await ns.get(`k:${hash}`);
    if (!raw) return null;
    try {
        const row = JSON.parse(raw) as KeyRow;
        return row.status === "active" ? row : null;
    } catch {
        return null;
    }
}

/** Authenticate a customer request; returns {row, response?} — response is set
 *  only on failure so the caller can `return auth.response`. */
export async function authCustomer(req: Request): Promise<{ row: KeyRow | null; response?: ReturnType<typeof err> }> {
    const token = bearerToken(req);
    if (!token) {
        return { row: null, response: err("unauthorized: send 'Authorization: Bearer <your-awaaz-api-key>'", 401) };
    }
    const row = await getKeyRow(token);
    if (!row) {
        return { row: null, response: err("unauthorized: invalid or revoked API key", 401) };
    }
    return { row };
}

export function isAdmin(req: Request): boolean {
    const expected = env().AWAAZ_ADMIN_KEY;
    if (!expected) return false;
    return bearerToken(req) === expected;
}

export function monthKey(): string {
    return new Date().toISOString().slice(0, 7); // YYYY-MM (UTC)
}

export async function getMonthUsage(keyId: string): Promise<UsageBucket> {
    const ns = env().USAGE;
    if (!ns) return { minutes: 0, chars: 0, requests: 0, cost_cents: 0 };
    const raw = await ns.get(`u:${keyId}:${monthKey()}`);
    if (!raw) return { minutes: 0, chars: 0, requests: 0, cost_cents: 0 };
    try {
        return JSON.parse(raw) as UsageBucket;
    } catch {
        return { minutes: 0, chars: 0, requests: 0, cost_cents: 0 };
    }
}

export type MeterDelta = {
    minutes?: number;
    chars?: number;
    costCents?: number;
};

/** Increment the monthly usage bucket for a key. jobId dedups async polls. */
export async function meterUsage(keyId: string, add: MeterDelta, jobId?: string): Promise<void> {
    const ns = env().USAGE;
    if (!ns) return;
    if (jobId) {
        const seen = await ns.get(`j:${jobId}`);
        if (seen) return; // already metered
    }
    const cur = await getMonthUsage(keyId);
    cur.minutes = Math.round((cur.minutes + (add.minutes ?? 0)) * 1000) / 1000;
    cur.chars += add.chars ?? 0;
    cur.requests += 1;
    cur.cost_cents += add.costCents ?? 0;
    await ns.put(`u:${keyId}:${monthKey()}`, JSON.stringify(cur));
    if (jobId) {
        await ns.put(`j:${jobId}`, "1", { expirationTtl: 7 * 24 * 3600 });
    }
}

export function checkQuota(
    row: KeyRow,
    used: UsageBucket,
    add: MeterDelta,
): { ok: boolean; reason?: string } {
    if (row.monthly_minutes_quota > 0 && used.minutes + (add.minutes ?? 0) > row.monthly_minutes_quota) {
        return { ok: false, reason: `monthly minutes quota exceeded (${used.minutes.toFixed(1)}/${row.monthly_minutes_quota})` };
    }
    if (row.monthly_chars_quota > 0 && used.chars + (add.chars ?? 0) > row.monthly_chars_quota) {
        return { ok: false, reason: `monthly characters quota exceeded (${used.chars}/${row.monthly_chars_quota})` };
    }
    return { ok: true };
}

/** Stash a pending meter for an async job — billed on poll COMPLETED. */
export async function putPending(jobId: string, p: { keyId: string; type: "transcribe" | "translate"; chars?: number }): Promise<void> {
    const ns = env().USAGE;
    if (!ns) return;
    await ns.put(`pending:${jobId}`, JSON.stringify(p), { expirationTtl: 24 * 3600 });
}

/** On poll COMPLETED: read pending meter and bill once (jobId dedups). */
export async function settlePending(jobId: string, output: Record<string, unknown>): Promise<void> {
    const ns = env().USAGE;
    if (!ns) return;
    const raw = await ns.get(`pending:${jobId}`);
    if (!raw) return;
    try {
        const p = JSON.parse(raw) as { keyId: string; type: "transcribe" | "translate"; chars?: number };
        if (p.type === "transcribe") {
            const duration = typeof output.duration === "number" ? output.duration : 0;
            if (duration > 0) await meterUsage(p.keyId, { minutes: duration / 60 }, jobId);
        } else {
            await meterUsage(p.keyId, { chars: p.chars ?? 0 }, jobId);
        }
        await ns.delete(`pending:${jobId}`);
    } catch {
        /* malformed pending — ignore */
    }
}

// ---- admin: key lifecycle ----

export async function createKey(opts: {
    label: string;
    plan?: string;
    monthly_minutes_quota?: number;
    monthly_chars_quota?: number;
    rate_limit_per_min?: number;
}): Promise<{ row: KeyRow; fullKey: string }> {
    const ns = env().KEYS;
    if (!ns) throw new Error("KEYS namespace not bound");
    const rand = crypto.getRandomValues(new Uint8Array(24));
    const hex = Array.from(rand)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    const fullKey = `awaaz_sk_${hex}`;
    const hash = await sha256(fullKey);
    const id = crypto.randomUUID();
    const row: KeyRow = {
        id,
        key_prefix: fullKey.slice(0, 14),
        label: opts.label,
        plan: opts.plan ?? "payg",
        status: "active",
        created_at: Date.now(),
        rate_limit_per_min: opts.rate_limit_per_min ?? 60,
        monthly_minutes_quota: opts.monthly_minutes_quota ?? 600,
        monthly_chars_quota: opts.monthly_chars_quota ?? 50000,
    };
    await ns.put(`k:${hash}`, JSON.stringify(row));
    await ns.put(`id:${id}`, hash);
    return { row, fullKey };
}

export async function listKeys(): Promise<(KeyRow & { usage: UsageBucket })[]> {
    const ns = env().KEYS;
    if (!ns) return [];
    const out: (KeyRow & { usage: UsageBucket })[] = [];
    let cursor: string | undefined;
    do {
        const res = await ns.list({ prefix: "k:", limit: 1000, cursor });
        for (const kv of res.keys) {
            const raw = await ns.get(kv.name);
            if (!raw) continue;
            try {
                const row = JSON.parse(raw) as KeyRow;
                const usage = await getMonthUsage(row.id);
                out.push({ ...row, usage });
            } catch {
                /* skip malformed */
            }
        }
        cursor = res.list_complete ? undefined : res.cursor;
    } while (cursor);
    return out.sort((a, b) => b.created_at - a.created_at);
}

export async function revokeKey(id: string): Promise<boolean> {
    const ns = env().KEYS;
    if (!ns) return false;
    const hash = await ns.get(`id:${id}`);
    if (!hash) return false;
    const raw = await ns.get(`k:${hash}`);
    if (!raw) return false;
    const row = JSON.parse(raw) as KeyRow;
    row.status = "revoked";
    await ns.put(`k:${hash}`, JSON.stringify(row));
    return true;
}

// ---- RunPod forwarding helpers ----

export function runpodBase(): string {
    const endpointId = env().RUNPOD_ENDPOINT_ID;
    if (!endpointId) throw new Error("RUNPOD_ENDPOINT_ID secret is not set on this worker");
    return `https://api.runpod.ai/v2/${endpointId}`;
}

export function runpodHeaders(): Record<string, string> {
    return {
        Authorization: `Bearer ${env().RUNPOD_API_KEY ?? ""}`,
        "Content-Type": "application/json",
    };
}
