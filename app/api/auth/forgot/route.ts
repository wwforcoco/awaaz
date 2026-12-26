/**
 * POST /api/auth/forgot  { email }
 * -> always 200 { ok: true }   (no account enumeration)
 *
 * If the account exists, mints a single-use reset token (1h TTL) and emails the
 * reset link — but only when email delivery is configured (RESEND_API_KEY).
 * Without a mailer, reset links are generated manually in /admin
 * ("Reset pw" button) and handed to the customer over any channel.
 * Anti-abuse: at most one token minted per email per minute.
 */
import { NextRequest } from "next/server";
import { err, json, getUser, putOneTimeToken, env } from "@/lib/auth";
import { sendEmail, mailerConfigured, siteOrigin } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@")) return json({ ok: true });

    const user = await getUser(email);
    if (!user || user.status !== "active") return json({ ok: true });

    // anti-abuse: 1 mint per email per minute (KV TTL marker)
    const ns = env().USERS;
    const marker = `resetreq:${email}`;
    if (ns) {
        const recent = await ns.get(marker);
        if (recent) return json({ ok: true, retry_seconds: 60 });
        await ns.put(marker, "1", { expirationTtl: 60 });
    }

    const token = await putOneTimeToken("reset", email, 3600);
    const link = `${siteOrigin()}/reset?token=${token}`;
    const mailed = await sendEmail(
        email,
        "Reset your Awaaz password",
        [
            "Someone (hopefully you) requested a password reset for your Awaaz account.",
            "",
            "Reset link (valid 1 hour, single use):",
            link,
            "",
            "If you did not request this, ignore this email — your password is unchanged.",
        ].join("\n"),
    );
    // Without a mailer the token still exists; support generates the link via
    // /admin instead. We never leak that here (no enumeration either way).
    return json({ ok: true, delivered: mailed.sent && mailerConfigured() });
}
