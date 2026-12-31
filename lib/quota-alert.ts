/**
 * Quota usage alerts — an email is sent to the account owner the FIRST time a
 * key crosses 80% of either monthly quota in a billing month.
 *
 * Called fire-and-forget (waitUntil) right after real metering happens:
 *   - transcribe sync / async settle (minutes)
 *   - translate sync / async settle (chars)
 *
 * On the FIRST crossing per quota per month a dedup flag is ALWAYS recorded in
 * KV (auditable state; also prevents a flood of surprise emails if a mailer is
 * attached later in the same month). The email itself goes out only when a
 * mailer is configured — without RESEND_API_KEY + MAIL_FROM the dashboard's
 * 80% banner (fed by /api/usage quota_pct) is the user-facing signal.
 *
 * Owner resolution: KeyRow.owner_email (signup keys set it automatically;
 * admin-created keys may pass owner_email), falling back to the label when it
 * looks like an email address.
 */

import { env, getKeyById, getMonthUsage, monthKey } from "./auth";
import { mailerConfigured, sendEmail, siteOrigin } from "./mailer";

const ALERT_THRESHOLD = 0.8;

function isEmailLike(s: string | undefined): boolean {
    return Boolean(s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

export async function maybeQuotaAlert(keyId: string): Promise<void> {
    try {
        const row = await getKeyById(keyId);
        if (!row || row.status !== "active") return;
        const email = row.owner_email ?? (isEmailLike(row.label) ? row.label : null);

        const used = await getMonthUsage(keyId);
        const ns = env().USAGE;
        if (!ns) return;
        const month = monthKey();

        const checks: { kind: "minutes" | "chars"; pct: number; quota: number; used: number; unit: string }[] = [
            {
                kind: "minutes",
                pct: row.monthly_minutes_quota > 0 ? used.minutes / row.monthly_minutes_quota : 0,
                quota: row.monthly_minutes_quota,
                used: used.minutes,
                unit: "transcription minutes",
            },
            {
                kind: "chars",
                pct: row.monthly_chars_quota > 0 ? used.chars / row.monthly_chars_quota : 0,
                quota: row.monthly_chars_quota,
                used: used.chars,
                unit: "translation characters",
            },
        ];

        for (const c of checks) {
            if (c.quota <= 0 || c.pct < ALERT_THRESHOLD) continue;
            const flag = `alert:${keyId}:${month}:${c.kind}`;
            if (await ns.get(flag)) continue; // already crossed + recorded this month
            await ns.put(flag, "1", { expirationTtl: 40 * 24 * 3600 });
            if (email && mailerConfigured()) {
                await sendEmail(
                    email,
                    `Awaaz: you've used ${Math.round(c.pct * 100)}% of your monthly ${c.unit}`,
                    [
                        `Hi there,`,
                        ``,
                        `Your Awaaz API key (${row.key_prefix}...) has used ${Math.round(c.used).toLocaleString()} of ${c.quota.toLocaleString()} monthly ${c.unit} (${Math.round(c.pct * 100)}%).`,
                        ``,
                        c.kind === "minutes"
                            ? `Transcription returns 402 "quota exceeded" once the cap is reached.`
                            : `Translation returns 402 "quota exceeded" once the cap is reached.`,
                        `Upgrade any time for a bigger quota: ${siteOrigin()}/dashboard (Plan & billing).`,
                        ``,
                        `— Awaaz (open-source speech & translation: Whisper large-v3, MADLAD-400)`,
                    ].join("\n"),
                );
            }
        }
    } catch {
        /* alerting is advisory — never break the metering path */
    }
}
