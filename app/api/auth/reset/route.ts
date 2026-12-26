/**
 * POST /api/auth/reset  { token, new_password }
 * -> 200 { ok: true, email }  — sets the new password, kills all sessions
 * -> 400 invalid/expired/used token, 400 weak password
 *
 * Tokens are single-use (deleted on take) and expire after 1h. The API key and
 * quotas are untouched — only the login password changes.
 */
import { NextRequest } from "next/server";
import { err, json, takeOneTimeToken, setUserPassword, killUserSessions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const password = typeof body.new_password === "string" ? body.new_password : "";
    if (!token) return err("token is required", 400);
    if (password.length < 8) return err("password must be at least 8 characters", 400);
    if (password.length > 200) return err("password too long", 400);

    const email = await takeOneTimeToken("reset", token);
    if (!email) return err("invalid or expired reset link — request a new one", 400);

    const ok = await setUserPassword(email, password);
    if (!ok) return err("account no longer exists", 400);
    const killed = await killUserSessions(email);
    return json({ ok: true, email, sessions_invalidated: killed });
}
