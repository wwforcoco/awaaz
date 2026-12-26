/** POST /api/auth/logout — destroy the session, clear the cookie. */
import { NextRequest, NextResponse } from "next/server";
import { destroySession, clearSessionCookieHeader } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    await destroySession(req);
    return NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "no-store", "Set-Cookie": clearSessionCookieHeader() } },
    );
}
