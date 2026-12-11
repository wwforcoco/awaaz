/**
 * Customer self-service: see your own usage + quotas for the current month.
 *
 *   GET /api/usage    Auth: Bearer <customer awaaz_sk_... key>
 *                    -> { key_prefix, label, plan, quotas, usage_this_month,
 *                         remaining: {minutes, chars} }
 */

import { NextRequest } from "next/server";
import { authCustomer, json, err, getMonthUsage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const { row, response } = await authCustomer(req);
    if (response) return response;

    const r = row!;
    const usage = await getMonthUsage(r.id);
    const remaining = {
        minutes: r.monthly_minutes_quota > 0 ? Math.max(0, r.monthly_minutes_quota - usage.minutes) : null,
        chars: r.monthly_chars_quota > 0 ? Math.max(0, r.monthly_chars_quota - usage.chars) : null,
    };
    return json({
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
        remaining,
        month: new Date().toISOString().slice(0, 7),
    });
}
