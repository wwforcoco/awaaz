/**
 * POST /api/keys/callback — save (or clear) the DEFAULT callback URL on the
 * account's API key. Async transcribe jobs then POST results there without the
 * customer passing callback_url on every request (request param still wins).
 *
 * Works with BOTH auth methods (session cookie or Bearer key).
 * Body: {"callback_url": "https://yourapp.com/hooks/awaaz"} | {"callback_url": null}
 * -> 200 { default_callback_url }   (null = cleared)
 */
import { NextRequest } from "next/server";
import { authAny, json, err, saveKeyRow } from "@/lib/auth";

export const dynamic = "force-dynamic";

function validCallbackUrl(v: unknown): string | null {
    if (typeof v !== "string") return null;
    const s = v.trim();
    if (!s || s.length > 2000) return null;
    try {
        const u = new URL(s);
        if (u.protocol !== "https:" && u.protocol !== "http:") return null;
        return s;
    } catch {
        return null;
    }
}

export async function POST(req: NextRequest) {
    const { row, response } = await authAny(req);
    if (response) return response;

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    // explicit null / "" clears; a string must be a valid http(s) URL
    const wantsClear = body.callback_url === null || body.callback_url === "";
    const url = validCallbackUrl(body.callback_url);
    if (!wantsClear && !url) {
        return err("callback_url must be a valid http(s) URL (max 2000 chars) or null to clear", 400);
    }

    const r = row!;
    if (wantsClear || !url) delete r.default_callback_url;
    else r.default_callback_url = url;
    await saveKeyRow(r);

    return json({ default_callback_url: r.default_callback_url ?? null });
}
