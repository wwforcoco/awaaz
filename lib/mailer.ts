/**
 * Awaaz mailer — env-gated transactional email via the Resend REST API
 * (plain fetch, no SDK, works on Workers).
 *
 * Activation (user, when ready):
 *   wrangler secret put RESEND_API_KEY   (re_... from resend.com, free tier)
 *   wrangler secret put MAIL_FROM        (e.g. "Awaaz <noreply@awaazen.com>";
 *                                         must be a verified Resend sender/domain)
 *
 * Without these the whole verification/reset flow still works — links are
 * handed to the customer through the dashboard / admin panel instead.
 */

import { env } from "@/lib/auth";

export type MailResult = { sent: boolean; reason?: string };

const SEND_TIMEOUT_MS = 8000;

export function mailerConfigured(): boolean {
    const e = env();
    return Boolean(e.RESEND_API_KEY && e.MAIL_FROM);
}

export async function sendEmail(to: string, subject: string, text: string): Promise<MailResult> {
    const e = env();
    if (!e.RESEND_API_KEY || !e.MAIL_FROM) {
        return { sent: false, reason: "email delivery not configured (RESEND_API_KEY/MAIL_FROM missing)" };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), SEND_TIMEOUT_MS);
    try {
        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${e.RESEND_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: e.MAIL_FROM,
                to: [to],
                subject,
                text,
            }),
            signal: ctrl.signal,
        });
        if (!res.ok) {
            const detail = await res.text().catch(() => "");
            return { sent: false, reason: `resend HTTP ${res.status}: ${detail.slice(0, 200)}` };
        }
        return { sent: true };
    } catch (exc) {
        return { sent: false, reason: `email send failed: ${(exc as Error).message}` };
    } finally {
        clearTimeout(timer);
    }
}

export function siteOrigin(): string {
    // public site; override with SITE_ORIGIN env if the app moves
    return env().SITE_ORIGIN || "https://awaazen.com";
}
