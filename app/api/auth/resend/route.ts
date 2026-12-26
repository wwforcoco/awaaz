/**
 * POST /api/auth/resend   — session auth. Re-sends the verification email.
 * -> 200 { sent: true }                                  (mailer configured)
 * -> 200 { sent: false, verify_url }                     (no mailer — the link
 *        is shown to the logged-in user directly; it proves "same browser
 *        that signed up" until an email provider is attached)
 * -> 400 already verified, 401 no session
 */
import { NextRequest } from "next/server";
import { err, json, getSessionEmail, getUser, putOneTimeToken } from "@/lib/auth";
import { sendEmail, mailerConfigured, siteOrigin } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const email = await getSessionEmail(req);
    if (!email) return err("unauthorized: sign in at /dashboard", 401);
    const user = await getUser(email);
    if (!user || user.status !== "active") return err("unauthorized: account not found", 401);
    if (user.email_verified !== false) return err("email already verified", 400);

    const token = await putOneTimeToken("verify", email, 48 * 3600);
    const link = `${siteOrigin()}/api/auth/verify?token=${token}`;
    const mailed = await sendEmail(
        email,
        "Verify your Awaaz email",
        [
            "Welcome to Awaaz!",
            "",
            "Confirm this email address to secure your account:",
            link,
            "",
            "The link is valid for 48 hours.",
        ].join("\n"),
    );
    if (mailed.sent) return json({ sent: true });
    return json({ sent: false, reason: mailed.reason, verify_url: link });
}
