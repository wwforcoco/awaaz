/**
 * Customer self-service: your own usage + quotas for the current month.
 * Works with BOTH auth methods:
 *   - dashboard session cookie (browser), or
 *   - Authorization: Bearer <customer awaaz_sk_... key> (scripts)
 *
 *   GET /api/usage -> { email?, key_prefix, label, plan, status, quotas,
 *                       usage_this_month, quota_pct, remaining, month,
 *                       default_callback_url }
 */

import { NextRequest } from "next/server";
import { authAny, json, getMonthUsage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const { row, user, response } = await authAny(req);
    if (response) return response;

    const r = row!;
    const usage = await getMonthUsage(r.id);
    const remaining = {
        minutes: r.monthly_minutes_quota > 0 ? Math.max(0, r.monthly_minutes_quota - usage.minutes) : null,
        chars: r.monthly_chars_quota > 0 ? Math.max(0, r.monthly_chars_quota - usage.chars) : null,
    };
    const pct = (used: number, quota: number) =>
        quota > 0 ? Math.min(100, Math.round((used / quota) * 1000) / 10) : 0;
    return json({
        email: user?.email ?? null,
        email_verified: user ? user.email_verified !== false : null,
        key_prefix: r.key_prefix,
        label: r.label,
        plan: r.plan,
        status: r.status,
        quotas: {
            monthly_minutes_quota: r.monthly_minutes_quota,
            monthly_chars_quota: r.monthly_chars_quota,
            rate_limit_per_min: r.rate_limit_per_min,
        },
        usage_this_month: usage,
        quota_pct: {
            minutes: pct(usage.minutes, r.monthly_minutes_quota),
            chars: pct(usage.chars, r.monthly_chars_quota),
        },
        remaining,
        month: new Date().toISOString().slice(0, 7),
        default_callback_url: r.default_callback_url ?? null,
    });
}
