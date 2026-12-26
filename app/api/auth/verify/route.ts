/**
 * GET /api/auth/verify?token=<48-hex>   — email verification link target.
 * Marks the account verified and redirects to the dashboard.
 * -> 302 /dashboard?verified=1      on success
 * -> 302 /dashboard?verify_failed=1 on invalid/expired/used token
 */
import { NextRequest, NextResponse } from "next/server";
import { takeOneTimeToken, markEmailVerified } from "@/lib/auth";
import { siteOrigin } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const token = req.nextUrl.searchParams.get("token")?.trim() ?? "";
    const email = token ? await takeOneTimeToken("verify", token) : null;
    if (!email) {
        return NextResponse.redirect(`${siteOrigin()}/dashboard?verify_failed=1`, 302);
    }
    await markEmailVerified(email);
    return NextResponse.redirect(`${siteOrigin()}/dashboard?verified=1`, 302);
}
