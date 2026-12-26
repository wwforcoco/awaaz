/** POST /api/auth/login  { email, password }  -> session cookie + identity */
import { NextRequest, NextResponse } from "next/server";
import { err, getUser, verifyPassword, createSession, sessionCookieHeader } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) return err("email and password are required", 400);

    const user = await getUser(email);
    // same generic message for unknown email and wrong password
    if (!user || !(await verifyPassword(password, user.pass))) {
        return err("wrong email or password", 401);
    }
    if (user.status !== "active") return err("this account is disabled", 403);

    const token = await createSession(email);
    return NextResponse.json(
        { email: user.email, key_prefix: user.key_prefix, plan: user.plan },
        { headers: { "Cache-Control": "no-store", "Set-Cookie": sessionCookieHeader(token) } },
    );
}
