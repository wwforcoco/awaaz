/**
 * Awaaz V2 auth + usage metering — shared by all /api routes.
 *
 * Customer keys live in Cloudflare KV (namespace binding `KEYS`):
 *   k:<sha256(token)>     -> JSON KeyRow            (auth lookup, hot path)
 *   id:<uuid>             -> sha256(token)           (admin index for revoke)
 *
 * Usage lives in KV (namespace binding `USAGE`):
 *   u:<keyId>:<YYYY-MM>   -> JSON UsageBucket        (monthly rollup)
 *   ud:<keyId>:<YYYY-MM-DD> -> JSON UsageBucket, TTL 35d (daily rollup — dashboard chart + CSV)
 *   j:<jobId>             -> "1", TTL 7d             (dedup so async polls
 *                                                       don't double-meter)
 *   jr:<jobId>            -> JSON {status,output}, TTL 7d (job result snapshot —
 *                                                       dashboard job history re-fetch)
 *   jobs:<keyId>          -> JSON JobEntry[], TTL 45d (last 20 jobs for the key)
 *   pending:<jobId>       -> JSON {keyId,type,chars,callback?} (async job metered
 *                                                       on poll COMPLETED, not at
 *                                                       submit — fair billing)
 *   rl:<keyId>:<minute>   -> count, TTL 120s         (fixed-window rate limit)
 *   cbd:<jobId>           -> "1", TTL 7d             (callback delivery dedup)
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
    /** account that owns this key (signup keys) — used for quota alert emails */
    owner_email?: string;
    /** fallback callback_url for async transcribe jobs (set in the dashboard) */
    default_callback_url?: string;
};

export type UsageBucket = {
    minutes: number;
    chars: number;
    requests: number;
    cost_cents: number;
};

export type PendingMeter = {
    keyId: string;
    type: "transcribe" | "translate";
    chars?: number;
    callback?: string;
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

type R2Like = {
    put(key: string, value: ReadableStream | ArrayBuffer | string, options?: unknown): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> } | null>;
};

type EnvBag = {
    KEYS?: KvLike;
    USAGE?: KvLike;
    USERS?: KvLike;
    UPLOADS?: R2Like;
    AWAAZ_ADMIN_KEY?: string;
    RUNPOD_API_KEY?: string;
    RUNPOD_ENDPOINT_ID?: string;
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    RESEND_API_KEY?: string;
    MAIL_FROM?: string;
    SITE_ORIGIN?: string;
};

export function env(): EnvBag {
    try {
        return getCloudflareContext().env as unknown as EnvBag;
    } catch {
        return process.env as unknown as EnvBag;
    }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "no-store", ...headers },
    });
}

export function err(message: string, status: number, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
    return json({ error: message, ...extra }, status, headers);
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

/** Increment the monthly usage bucket for a key. jobId dedups async polls.
 *  Also rolls a per-day bucket (ud:) for the dashboard daily chart + CSV. */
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

    // daily rollup (dashboard chart / CSV export) — best effort, never blocks metering
    try {
        const dayKey = `ud:${keyId}:${new Date().toISOString().slice(0, 10)}`;
        let d: UsageBucket = { minutes: 0, chars: 0, requests: 0, cost_cents: 0 };
        const rawDay = await ns.get(dayKey);
        if (rawDay) {
            try {
                d = JSON.parse(rawDay) as UsageBucket;
            } catch {
                /* start fresh */
            }
        }
        d.minutes = Math.round((d.minutes + (add.minutes ?? 0)) * 1000) / 1000;
        d.chars += add.chars ?? 0;
        d.requests += 1;
        d.cost_cents += add.costCents ?? 0;
        await ns.put(dayKey, JSON.stringify(d), { expirationTtl: 35 * 24 * 3600 });
    } catch {
        /* daily rollup is advisory — ignore failures */
    }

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
export async function putPending(jobId: string, p: PendingMeter): Promise<void> {
    const ns = env().USAGE;
    if (!ns) return;
    await ns.put(`pending:${jobId}`, JSON.stringify(p), { expirationTtl: 24 * 3600 });
}

/** On poll COMPLETED: read pending meter and bill once (jobId dedups).
 *  Returns the pending record (with callback URL if any) before deletion. */
export async function settlePending(jobId: string, output: Record<string, unknown>): Promise<PendingMeter | null> {
    const ns = env().USAGE;
    if (!ns) return null;
    const raw = await ns.get(`pending:${jobId}`);
    if (!raw) return null;
    let p: PendingMeter | null = null;
    try {
        p = JSON.parse(raw) as PendingMeter;
        if (p.type === "transcribe") {
            const duration = typeof output.duration === "number" ? output.duration : 0;
            if (duration > 0) await meterUsage(p.keyId, { minutes: duration / 60 }, jobId);
        } else {
            await meterUsage(p.keyId, { chars: p.chars ?? 0 }, jobId);
        }
    } catch {
        p = null; /* malformed pending — ignore */
    }
    await ns.delete(`pending:${jobId}`);
    return p;
}

/** FAILED/CANCELLED jobs: drop the pending meter WITHOUT billing anything. */
export async function dropPending(jobId: string): Promise<PendingMeter | null> {
    const ns = env().USAGE;
    if (!ns) return null;
    const raw = await ns.get(`pending:${jobId}`);
    if (!raw) return null;
    await ns.delete(`pending:${jobId}`);
    try {
        return JSON.parse(raw) as PendingMeter;
    } catch {
        return null;
    }
}

// ---- job history (dashboard: last 20 jobs per key + 7-day result re-fetch) ----

export type JobEntry = {
    job_id: string;
    kind: "transcribe" | "translate";
    mode: "sync" | "async";
    status: string;
    minutes?: number;
    chars?: number;
    error?: string;
    created_at: number;
    done_at?: number;
};

const JOB_INDEX_CAP = 20;
const JOB_INDEX_TTL = 45 * 24 * 3600; // outlives the 7d result window

async function readJobIndex(keyId: string): Promise<JobEntry[]> {
    const raw = await env().USAGE?.get(`jobs:${keyId}`);
    if (!raw) return [];
    try {
        const arr = JSON.parse(raw) as JobEntry[];
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
}

/** Append a job to the key's history (newest first, capped). */
export async function recordJob(keyId: string, entry: JobEntry): Promise<void> {
    const ns = env().USAGE;
    if (!ns || !entry.job_id) return;
    try {
        const list = await readJobIndex(keyId);
        const filtered = list.filter((j) => j.job_id !== entry.job_id);
        filtered.unshift(entry);
        await ns.put(`jobs:${keyId}`, JSON.stringify(filtered.slice(0, JOB_INDEX_CAP)), {
            expirationTtl: JOB_INDEX_TTL,
        });
    } catch {
        /* job history is advisory — never break the API response */
    }
}

/** Flip a job to a terminal state in the index (append if missing). */
export async function markJobDone(
    keyId: string,
    jobId: string,
    patch: { status: string; kind?: "transcribe" | "translate"; mode?: "sync" | "async"; minutes?: number; chars?: number; error?: string },
): Promise<void> {
    const ns = env().USAGE;
    if (!ns || !jobId) return;
    try {
        const list = await readJobIndex(keyId);
        const entry = list.find((j) => j.job_id === jobId);
        if (entry) {
            entry.status = patch.status;
            entry.done_at = Date.now();
            if (patch.minutes != null) entry.minutes = patch.minutes;
            if (patch.chars != null) entry.chars = patch.chars;
            if (patch.error) entry.error = patch.error;
        } else {
            list.unshift({
                job_id: jobId,
                kind: patch.kind ?? "transcribe",
                mode: patch.mode ?? "async",
                status: patch.status,
                minutes: patch.minutes,
                chars: patch.chars,
                error: patch.error,
                created_at: Date.now(),
                done_at: Date.now(),
            });
        }
        await ns.put(`jobs:${keyId}`, JSON.stringify(list.slice(0, JOB_INDEX_CAP)), {
            expirationTtl: JOB_INDEX_TTL,
        });
    } catch {
        /* advisory */
    }
}

/** Snapshot a finished job's output for 7-day re-fetch from the dashboard. */
export async function putJobResult(jobId: string, result: { status: string; output: Record<string, unknown> }): Promise<void> {
    const ns = env().USAGE;
    if (!ns || !jobId) return;
    try {
        await ns.put(`jr:${jobId}`, JSON.stringify(result), { expirationTtl: 7 * 24 * 3600 });
    } catch {
        /* advisory */
    }
}

export async function getJobIndex(keyId: string): Promise<JobEntry[]> {
    const list = await readJobIndex(keyId);
    return list.slice(0, JOB_INDEX_CAP);
}

export async function getJobResult(jobId: string): Promise<{ status: string; output: Record<string, unknown> } | null> {
    const raw = await env().USAGE?.get(`jr:${jobId}`);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as { status: string; output: Record<string, unknown> };
    } catch {
        return null;
    }
}

// ---- rate limiting (fixed-window, KV) ----

/**
 * Fixed-window per-minute rate limiter backed by USAGE KV.
 * Bucket key `rl:<keyId>:<epochMinute>` (TTL 120s). KV has no atomic INCR, so
 * concurrent requests may race — that only means a burst slightly over the
 * limit can slip through, which is fine for burst protection (the monthly
 * quota is the real spend cap).
 */
export async function checkRateLimit(
    keyId: string,
    limitPerMin: number,
): Promise<{ ok: boolean; retryAfter: number; remaining: number }> {
    const ns = env().USAGE;
    if (!ns || !(limitPerMin > 0)) return { ok: true, retryAfter: 0, remaining: limitPerMin };
    const minute = Math.floor(Date.now() / 60_000);
    const key = `rl:${keyId}:${minute}`;
    let count = 0;
    const raw = await ns.get(key);
    if (raw) {
        try {
            count = parseInt(raw, 10) || 0;
        } catch {
            count = 0;
        }
    }
    if (count >= limitPerMin) {
        const retryAfter = Math.max(1, 60 - Math.floor((Date.now() % 60_000) / 1000));
        return { ok: false, retryAfter, remaining: 0 };
    }
    await ns.put(key, String(count + 1), { expirationTtl: 120 });
    return { ok: true, retryAfter: 0, remaining: Math.max(0, limitPerMin - count - 1) };
}

/** Mark an outbound webhook as delivered exactly once (cb:<jobId> dedup). */
export async function claimCallbackDelivery(jobId: string): Promise<boolean> {
    const ns = env().USAGE;
    if (!ns) return true; // no KV — best effort, deliver
    const key = `cbd:${jobId}`;
    const seen = await ns.get(key);
    if (seen) return false;
    await ns.put(key, "1", { expirationTtl: 7 * 24 * 3600 });
    return true;
}

// ---- admin: key lifecycle ----

export async function createKey(opts: {
    label: string;
    plan?: string;
    monthly_minutes_quota?: number;
    monthly_chars_quota?: number;
    rate_limit_per_min?: number;
    owner_email?: string;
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
        ...(opts.owner_email ? { owner_email: opts.owner_email } : {}),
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

// ---- customer accounts (email + password) ----
// USERS KV namespace:
//   user:<email>   -> JSON UserRow
//   sess:<token>   -> JSON {email}, TTL 30d (cookie session)

export const SESSION_COOKIE = "awaaz_sess";
const SESSION_TTL = 30 * 24 * 3600;
// PBKDF2-SHA256, 25k iterations — ~5-10ms native CPU, safe on Workers free
// plan; raise to 100k+ once on Workers Paid.
const PBKDF2_ITERATIONS = 25_000;

export type UserRow = {
    email: string;
    pass: string; // pbkdf2$iters$salt_b64$hash_b64
    created_at: number;
    key_id: string;
    key_prefix: string;
    plan: string;
    status: "active" | "disabled";
    /** absent/undefined = verified (legacy accounts); false = pending verification */
    email_verified?: boolean;
};

function toB64(bytes: Uint8Array): string {
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
}

function fromB64(s: string): Uint8Array {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
        key,
        256,
    );
    return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
    return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [scheme, itersStr, saltB64, hashB64] = stored.split("$");
    if (scheme !== "pbkdf2" || !saltB64 || !hashB64) return false;
    const got = await pbkdf2(password, fromB64(saltB64), parseInt(itersStr, 10) || PBKDF2_ITERATIONS);
    const want = fromB64(hashB64);
    if (got.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
}

export async function getUser(email: string): Promise<UserRow | null> {
    const ns = env().USERS;
    if (!ns) return null;
    const raw = await ns.get(`user:${email}`);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as UserRow;
    } catch {
        return null;
    }
}

export async function createUserAccount(
    email: string,
    password: string,
    emailVerified = false,
): Promise<{ user: UserRow; fullKey: string }> {
    const ns = env().USERS;
    if (!ns) throw new Error("USERS namespace not bound");
    const { row, fullKey } = await createKey({ label: email, owner_email: email });
    const user: UserRow = {
        email,
        pass: await hashPassword(password),
        created_at: Date.now(),
        key_id: row.id,
        key_prefix: row.key_prefix,
        plan: row.plan,
        status: "active",
        email_verified: emailVerified,
    };
    await ns.put(`user:${email}`, JSON.stringify(user));
    return { user, fullKey };
}

export async function saveUserRow(user: UserRow): Promise<void> {
    await env().USERS?.put(`user:${user.email}`, JSON.stringify(user));
}

export async function setUserPassword(email: string, newPassword: string): Promise<boolean> {
    const user = await getUser(email);
    if (!user) return false;
    user.pass = await hashPassword(newPassword);
    await saveUserRow(user);
    return true;
}

export async function markEmailVerified(email: string): Promise<void> {
    const user = await getUser(email);
    if (!user) return;
    user.email_verified = true;
    await saveUserRow(user);
}

/** Delete every active session belonging to an email (password reset). */
export async function killUserSessions(email: string): Promise<number> {
    const ns = env().USERS;
    if (!ns) return 0;
    let killed = 0;
    let cursor: string | undefined;
    do {
        const res = await ns.list({ prefix: "sess:", limit: 1000, cursor });
        for (const kv of res.keys) {
            const raw = await ns.get(kv.name);
            if (!raw) continue;
            try {
                if ((JSON.parse(raw) as { email: string }).email === email) {
                    await ns.delete(kv.name);
                    killed += 1;
                }
            } catch {
                /* skip malformed */
            }
        }
        cursor = res.list_complete ? undefined : res.cursor;
    } while (cursor);
    return killed;
}

// ---- one-time tokens (email verification + password reset) ----
// USERS KV:  verify:<token> / reset:<token> -> JSON {email}, short TTL

export function randomToken(): string {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
}

export async function putOneTimeToken(
    kind: "verify" | "reset",
    email: string,
    ttlSeconds: number,
): Promise<string> {
    const ns = env().USERS;
    if (!ns) throw new Error("USERS namespace not bound");
    const token = randomToken();
    await ns.put(`${kind}:${token}`, JSON.stringify({ email }), { expirationTtl: ttlSeconds });
    return token;
}

/** Single-use: returns the email the token was issued for, then deletes it. */
export async function takeOneTimeToken(kind: "verify" | "reset", token: string): Promise<string | null> {
    const ns = env().USERS;
    if (!ns || !/^[a-f0-9]{48}$/.test(token)) return null;
    const raw = await ns.get(`${kind}:${token}`);
    if (!raw) return null;
    await ns.delete(`${kind}:${token}`);
    try {
        return (JSON.parse(raw) as { email: string }).email || null;
    } catch {
        return null;
    }
}

export async function regenerateUserKey(user: UserRow): Promise<{ user: UserRow; fullKey: string }> {
    const old = await getKeyById(user.key_id);
    await revokeKey(user.key_id);
    const { row, fullKey } = await createKey({
        label: user.email,
        plan: old?.plan,
        monthly_minutes_quota: old?.monthly_minutes_quota,
        monthly_chars_quota: old?.monthly_chars_quota,
        rate_limit_per_min: old?.rate_limit_per_min,
        owner_email: user.email,
    });
    // regenerate keeps the customer's saved default callback URL
    if (old?.default_callback_url) row.default_callback_url = old.default_callback_url;
    user.key_id = row.id;
    user.key_prefix = row.key_prefix;
    await env().USERS!.put(`user:${user.email}`, JSON.stringify(user));
    return { user, fullKey };
}

export async function getKeyById(keyId: string): Promise<KeyRow | null> {
    const ns = env().KEYS;
    if (!ns) return null;
    const hash = await ns.get(`id:${keyId}`);
    if (!hash) return null;
    const raw = await ns.get(`k:${hash}`);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as KeyRow;
    } catch {
        return null;
    }
}

/** Overwrite a key row in place (quota/plan changes from billing + admin). */
export async function saveKeyRow(row: KeyRow): Promise<void> {
    const ns = env().KEYS;
    if (!ns) return;
    const hash = await ns.get(`id:${row.id}`);
    if (!hash) return;
    await ns.put(`k:${hash}`, JSON.stringify(row));
}

/** Set an account's plan and raise/lower its key quotas (Stripe webhooks call this). */
export async function updateUserPlan(
    email: string,
    plan: string,
    minutesQuota: number,
    charsQuota: number,
): Promise<void> {
    const user = await getUser(email);
    if (!user) return;
    user.plan = plan;
    await env().USERS!.put(`user:${email}`, JSON.stringify(user));
    const row = await getKeyById(user.key_id);
    if (row && row.status === "active") {
        row.plan = plan;
        row.monthly_minutes_quota = minutesQuota;
        row.monthly_chars_quota = charsQuota;
        await saveKeyRow(row);
    }
}

// ---- sessions (cookie-based) ----

export async function createSession(email: string): Promise<string> {
    const ns = env().USERS;
    if (!ns) throw new Error("USERS namespace not bound");
    const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
    await ns.put(`sess:${token}`, JSON.stringify({ email }), { expirationTtl: SESSION_TTL });
    return token;
}

export function sessionCookieHeader(token: string): string {
    return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`;
}

export function clearSessionCookieHeader(): string {
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function getSessionEmail(req: Request): Promise<string | null> {
    const cookie = req.headers.get("cookie") ?? "";
    const m = cookie.match(new RegExp(`(?:^|;\\\\s*)${SESSION_COOKIE}=([A-Za-z0-9]+)`));
    if (!m) return null;
    const ns = env().USERS;
    if (!ns) return null;
    const raw = await ns.get(`sess:${m[1]}`);
    if (!raw) return null;
    try {
        return (JSON.parse(raw) as { email: string }).email;
    } catch {
        return null;
    }
}

export async function destroySession(req: Request): Promise<void> {
    const cookie = req.headers.get("cookie") ?? "";
    const m = cookie.match(new RegExp(`(?:^|;\\\\s*)${SESSION_COOKIE}=([A-Za-z0-9]+)`));
    if (!m) return;
    await env().USERS?.delete(`sess:${m[1]}`);
}

/** Run a promise in the Workers waitUntil context when available (fire-and-forget). */
export function waitUntilSafe(p: Promise<unknown>): void {
    try {
        getCloudflareContext().ctx?.waitUntil(p);
    } catch {
        // no ctx (local dev) — fire and forget
        void p;
    }
}

/** Authenticate via Bearer API key OR dashboard session cookie. */
export async function authAny(req: Request): Promise<{
    row: KeyRow | null;
    user: UserRow | null;
    response?: ReturnType<typeof err>;
}> {
    const token = bearerToken(req);
    if (token) {
        const row = await getKeyRow(token);
        if (!row) return { row: null, user: null, response: err("unauthorized: invalid or revoked API key", 401) };
        return { row, user: null };
    }
    const email = await getSessionEmail(req);
    if (!email) {
        return {
            row: null,
            user: null,
            response: err("unauthorized: sign in at /dashboard or send 'Authorization: Bearer <your-awaaz-api-key>'", 401),
        };
    }
    const user = await getUser(email);
    if (!user || user.status !== "active") {
        return { row: null, user: null, response: err("unauthorized: account not found", 401) };
    }
    const row = await getKeyById(user.key_id);
    if (!row || row.status !== "active") {
        return { row: null, user, response: err("unauthorized: API key revoked — regenerate it in the dashboard", 401) };
    }
    return { row, user };
}
