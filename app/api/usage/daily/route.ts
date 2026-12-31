/**
 * GET /api/usage/daily?days=30[&format=csv] — per-day usage for YOUR key.
 * Works with BOTH auth methods (dashboard session cookie or Bearer key).
 *
 * Data source: daily rollup buckets (`ud:<keyId>:<YYYY-MM-DD>`, TTL 35d) that
 * meterUsage writes alongside the monthly totals — so days before this feature
 * shipped simply show as missing (0) rather than being back-filled.
 *
 * JSON  -> 200 { key_prefix, days: [ {day, minutes, chars, requests, cost_cents} ] }
 *          ascending by day, up to `days` (default 30, max 90).
 * CSV   -> text/csv attachment (day,audio_minutes,translation_chars,requests,cost_cents)
 */
import { NextRequest, NextResponse } from "next/server";
import { authAny, json, err, env } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Bucket = { day: string; minutes: number; chars: number; requests: number; cost_cents: number };

export async function GET(req: NextRequest) {
    const { row, response } = await authAny(req);
    if (response) return response;

    const sp = req.nextUrl.searchParams;
    const days = Math.min(90, Math.max(1, parseInt(sp.get("days") ?? "30", 10) || 30));
    const format = (sp.get("format") ?? "").toLowerCase();

    const ns = env().USAGE;
    const buckets: Bucket[] = [];
    if (ns) {
        const prefix = `ud:${row!.id}:`;
        let cursor: string | undefined;
        do {
            const res = await ns.list({ prefix, limit: 1000, cursor });
            for (const kv of res.keys) {
                const raw = await ns.get(kv.name);
                if (!raw) continue;
                try {
                    const u = JSON.parse(raw) as { minutes: number; chars: number; requests: number; cost_cents: number };
                    buckets.push({
                        day: kv.name.slice(prefix.length), // YYYY-MM-DD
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

    // keep only the requested window, ascending
    const cutoff = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString().slice(0, 10);
    buckets.sort((a, b) => (a.day < b.day ? -1 : 1));
    const windowed = buckets.filter((b) => b.day >= cutoff);

    if (format === "csv") {
        const lines = ["day,audio_minutes,translation_chars,requests,cost_cents"];
        for (const b of windowed) {
            lines.push(`${b.day},${b.minutes},${b.chars},${b.requests},${(b.cost_cents / 100).toFixed(4)}`);
        }
        const stamp = new Date().toISOString().slice(0, 10);
        return new NextResponse(`${lines.join("\n")}\n`, {
            status: 200,
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="awaaz-usage-${row!.key_prefix}-${stamp}.csv"`,
                "Cache-Control": "no-store",
            },
        });
    }

    if (format) return err("format must be empty or 'csv'", 400);
    return json({ key_prefix: row!.key_prefix, days: windowed });
}
