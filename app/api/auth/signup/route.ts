/**
 * POST /api/auth/signup  { email, password }
 * -> 201 { email, key (FULL — shown once), key_prefix, plan }  + session cookie
 *
 * Creates the account, issues the customer's API key (label = email), and
 * starts a 30-day session. The full key is returned exactly once; only its
 * SHA-256 hash is stored.
 */
import { NextRequest, NextResponse } from "next/server";
import { err, getUser, createUserAccount, createSession, sessionCookieHeader } from "@/lib/auth";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!EMAIL_RE.test(email)) return err("a valid email address is required", 400);
    if (password.length < 8) return err("password must be at least 8 characters", 400);
    if (password.length > 200) return err("password too long", 400);

    const existing = await getUser(email);
    if (existing) return err("an account with this email already exists — sign in instead", 409);

    try {
        const { user, fullKey } = await createUserAccount(email, password);
        const token = await createSession(email);
        return NextResponse.json(
            { email: user.email, key: fullKey, key_prefix: user.key_prefix, plan: user.plan },
            {
                status: 201,
                headers: { "Cache-Control": "no-store", "Set-Cookie": sessionCookieHeader(token) },
            },
        );
    } catch (exc) {
        return err(`signup failed: ${(exc as Error).message}`, 500);
    }
}
