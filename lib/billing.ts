/**
 * Awaaz billing (Stripe, no third-party SDK — plain REST via fetch).
 *
 * Plans live here; quotas are enforced by lib/auth.ts on the key row.
 * Activation is env-gated: the worker returns 503 "billing is not configured"
 * until the owner sets STRIPE_SECRET_KEY (+ STRIPE_WEBHOOK_SECRET for the
 * webhook). Nothing else in the API depends on these secrets.
 *
 * Checkout flow (subscription, inline price_data — no Dashboard price setup):
 *   browser -> POST /api/stripe/checkout {plan} -> Stripe Checkout URL
 *   Stripe  -> POST /api/stripe/webhook  checkout.session.completed
 *           -> updateUserPlan(email, plan) raises the account key quotas.
 *
 * Webhook endpoint to configure in the Stripe Dashboard:
 *   https://awaazen.com/api/stripe/webhook
 *   events: checkout.session.completed, customer.subscription.deleted
 */

import { env } from "./auth";

export type PlanId = "free" | "payg" | "starter" | "pro";

export type PlanSpec = {
    label: string;
    price_cents: number; // USD per month, 0 = free
    minutes: number; // monthly transcription minutes quota
    chars: number; // monthly translation characters quota
};

export const PLANS: Record<PlanId, PlanSpec> = {
    free: { label: "Free", price_cents: 0, minutes: 600, chars: 50_000 },
    payg: { label: "Free", price_cents: 0, minutes: 600, chars: 50_000 }, // legacy alias of free
    starter: { label: "Starter", price_cents: 1_900, minutes: 3_000, chars: 300_000 },
    pro: { label: "Pro", price_cents: 4_900, minutes: 10_000, chars: 1_000_000 },
};

export const PAID_PLANS: PlanId[] = ["starter", "pro"];

export function isPaidPlan(p: unknown): p is "starter" | "pro" {
    return p === "starter" || p === "pro";
}

/** Quotas for a known plan id (payg aliases free); null for unknown. */
export function planQuotas(p: unknown): { minutes: number; chars: number } | null {
    const spec = PLANS[p as PlanId];
    if (!spec) return null;
    return { minutes: spec.minutes, chars: spec.chars };
}

export function billingConfigured(): boolean {
    return Boolean(env().STRIPE_SECRET_KEY);
}

/** Create a Stripe Checkout Session (subscription, monthly, inline price). */
export async function stripeCreateCheckoutSession(opts: {
    email: string;
    plan: "starter" | "pro";
    origin: string;
}): Promise<{ url: string }> {
    const sk = env().STRIPE_SECRET_KEY;
    if (!sk) throw new Error("billing is not configured: STRIPE_SECRET_KEY is missing on the worker");
    const spec = PLANS[opts.plan];

    const body = new URLSearchParams();
    body.set("mode", "subscription");
    body.set("customer_email", opts.email);
    body.set("client_reference_id", opts.email);
    body.set("success_url", `${opts.origin}/dashboard?upgraded=1`);
    body.set("cancel_url", `${opts.origin}/dashboard?billing=1`);
    // session metadata (webhook reads these on checkout.session.completed)
    body.set("metadata[email]", opts.email);
    body.set("metadata[plan]", opts.plan);
    // subscription metadata (webhook reads these on customer.subscription.deleted)
    body.set("subscription_data[metadata][email]", opts.email);
    body.set("subscription_data[metadata][plan]", opts.plan);
    body.set("line_items[0][quantity]", "1");
    body.set("line_items[0][price_data][currency]", "usd");
    body.set("line_items[0][price_data][unit_amount]", String(spec.price_cents));
    body.set("line_items[0][price_data][recurring][interval]", "month");
    body.set("line_items[0][price_data][product_data][name]", `Awaaz ${spec.label} plan`);
    body.set(
        "line_items[0][price_data][product_data][description]",
        `${spec.minutes.toLocaleString()} transcription minutes + ${spec.chars.toLocaleString()} translation characters per month (open-source models: Whisper large-v3, MADLAD-400)`,
    );

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${sk}`,
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "awaaz-billing/1.0",
        },
        body,
    });
    const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: { message?: string };
    };
    if (!res.ok || !data.url) {
        throw new Error(data.error?.message || `Stripe returned HTTP ${res.status}`);
    }
    return { url: data.url };
}

/** Verify Stripe's Stripe-Signature header (t=...,v1=...) against the raw body. */
export async function verifyStripeSignature(
    rawBody: string,
    sigHeader: string,
    secret: string,
): Promise<boolean> {
    const parts: Record<string, string> = {};
    for (const piece of sigHeader.split(",")) {
        const idx = piece.indexOf("=");
        if (idx > 0) parts[piece.slice(0, idx).trim()] = piece.slice(idx + 1).trim();
    }
    const t = parts["t"];
    const v1 = parts["v1"];
    if (!t || !v1) return false;

    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`));
    const hex = Array.from(new Uint8Array(mac))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

    // constant-time-ish compare + 10-minute freshness window
    if (hex.length !== v1.length) return false;
    let diff = 0;
    for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
    const age = Math.abs(Date.now() / 1000 - parseInt(t, 10));
    return diff === 0 && age < 600;
}
