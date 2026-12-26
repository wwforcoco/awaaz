/**
 * GET /api/usage/history   — month-by-month usage for YOUR key (last 12 months).
 * Works with BOTH auth methods (session cookie or Bearer key).
 * -> 200 { key_prefix, months: [ {month, minutes, chars, requests, cost_cents} ] }
 *         sorted newest first; current month included.
 *
 * Data comes straight from the monthly rollup buckets (`u:<keyId>:<YYYY-MM>`)
 * that metering has been writing since day one — no schema change needed.
 */
import { NextRequest } from "next/server";
import { authAny, json, env } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Bucket = { month: string; minutes: number; chars: number; requests: number; cost_cents: number };

export async function GET(req: NextRequest) {
    const { row, response } = await authAny(req);
    if (response) return response;

    const ns = env().USAGE;
    const months: Bucket[] = [];
    if (ns) {
        const prefix = `u:${row!.id}:`;
        let cursor: string | undefined;
        do {
            const res = await ns.list({ prefix, limit: 1000, cursor });
            for (const kv of res.keys) {
                const raw = await ns.get(kv.name);
                if (!raw) continue;
                try {
                    const u = JSON.parse(raw) as { minutes: number; chars: number; requests: number; cost_cents: number };
                    months.push({
                        month: kv.name.slice(prefix.length), // YYYY-MM
                        minutes: Math.round((u.minutes ?? 0) * 1000) / 1000,
                        chars: u.chars ?? 0,
                        requests: u.requests ?? 0,
                        cost_cents: u.cost_cents ?? 0,
                    });
                } catch {
                    /* skip malformed */
                }
            }
            cursor = res.list_complete ? undefined : res.cursor;
        } while (cursor);
    }
    months.sort((a, b) => (a.month < b.month ? 1 : -1));
    return json({
        key_prefix: row!.key_prefix,
        months: months.slice(0, 12),
    });
}
