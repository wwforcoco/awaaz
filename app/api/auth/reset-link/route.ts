/**
 * POST /api/auth/reset-link  { email }      — ADMIN ONLY (Bearer AWAAZ_ADMIN_KEY)
 * -> 200 { reset_url, expires_in: 3600 }    — one-time reset link to hand to
 *                                             the customer (no mailer needed)
 * -> 403 bad admin key, 404 unknown email
 */
import { NextRequest } from "next/server";
import { err, json, getUser, putOneTimeToken, isAdmin } from "@/lib/auth";
import { siteOrigin } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    if (!isAdmin(req)) return err("forbidden: admin key required", 403);

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) return err("email is required", 400);
    const user = await getUser(email);
    if (!user) return err("no account with this email", 404);

    const token = await putOneTimeToken("reset", email, 3600);
    return json({
        reset_url: `${siteOrigin()}/reset?token=${token}`,
        expires_in: 3600,
        hint: "One-time link — send it to the customer. They set a new password; all their sessions are logged out.",
    });
}
