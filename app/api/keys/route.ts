/**
 * Awaaz admin key management — guarded by AWAAZ_ADMIN_KEY (a worker secret,
 * separate from customer keys).
 *
 *   POST /api/keys            { label, plan?, monthly_minutes_quota?,
 *                               monthly_chars_quota?, rate_limit_per_min?,
 *                               owner_email? }
 *                             -> { key (shown ONCE), id, key_prefix, ... }
 *   GET  /api/keys            -> { keys: [ {id, key_prefix, label, plan, status,
 *                                           created_at, quotas, usage} ] }
 *   POST /api/keys/revoke     { id }  -> { ok: true }
 *
 * Use the admin key only from your own scripts/console, never from the browser.
 */

import { NextRequest } from "next/server";
import { isAdmin, json, err, createKey, listKeys, revokeKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    if (!isAdmin(req)) return err("forbidden: admin key required", 403);

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    const label = typeof body.label === "string" ? body.label.trim() : "";
    if (!label) return err("label is required (e.g. customer email or name)", 400);

    const num = (v: unknown) => (typeof v === "number" && v >= 0 ? v : undefined);

    try {
        const { row, fullKey } = await createKey({
            label,
            plan: typeof body.plan === "string" ? body.plan : undefined,
            monthly_minutes_quota: num(body.monthly_minutes_quota),
            monthly_chars_quota: num(body.monthly_chars_quota),
            rate_limit_per_min: num(body.rate_limit_per_min),
            // quota-alert emails go here when the key crosses 80% of its quotas
            owner_email: typeof body.owner_email === "string" && body.owner_email.trim() ? body.owner_email.trim() : undefined,
        });
        return json(
            {
                key: fullKey,
                id: row.id,
                key_prefix: row.key_prefix,
                label: row.label,
                plan: row.plan,
                status: row.status,
                quotas: {
                    monthly_minutes_quota: row.monthly_minutes_quota,
                    monthly_chars_quota: row.monthly_chars_quota,
                    rate_limit_per_min: row.rate_limit_per_min,
                },
            },
            201,
        );
    } catch (exc) {
        return err(`key creation failed: ${(exc as Error).message}`, 500);
    }
}

export async function GET(req: NextRequest) {
    if (!isAdmin(req)) return err("forbidden: admin key required", 403);
    const keys = await listKeys();
    return json({
        keys: keys.map((k) => ({
            id: k.id,
            key_prefix: k.key_prefix,
            label: k.label,
            plan: k.plan,
            status: k.status,
            created_at: k.created_at,
            quotas: {
                monthly_minutes_quota: k.monthly_minutes_quota,
                monthly_chars_quota: k.monthly_chars_quota,
                rate_limit_per_min: k.rate_limit_per_min,
            },
            usage_this_month: k.usage,
        })),
    });
}
