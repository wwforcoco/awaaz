/**
 * POST /api/stripe/webhook — Stripe events → plan changes.
 *
 * Configure in the Stripe Dashboard:
 *   endpoint: https://awaazen.com/api/stripe/webhook
 *   events:   checkout.session.completed, customer.subscription.deleted
 *   secret:   `wrangler secret put STRIPE_WEBHOOK_SECRET` (whsec_...)
 *
 * Signature-verified (HMAC-SHA256 over "{t}.{rawBody}") per Stripe's scheme.
 * Idempotent: updateUserPlan is a set operation, redeliveries are harmless.
 */

import { NextRequest, NextResponse } from "next/server";
import { env, err, updateUserPlan } from "@/lib/auth";
import { planQuotas, verifyStripeSignature } from "@/lib/billing";

export const dynamic = "force-dynamic";

type StripeEvent = {
    type?: string;
    data?: { object?: Record<string, unknown> };
};

export async function POST(req: NextRequest) {
    const secret = env().STRIPE_WEBHOOK_SECRET;
    if (!secret) {
        return err("billing is not configured: STRIPE_WEBHOOK_SECRET is missing on the worker", 503);
    }

    const raw = await req.text();
    const sig = req.headers.get("stripe-signature") ?? "";
    if (!(await verifyStripeSignature(raw, sig, secret))) {
        return err("invalid Stripe signature", 400);
    }

    let event: StripeEvent;
    try {
        event = JSON.parse(raw) as StripeEvent;
    } catch {
        return err("invalid JSON payload", 400);
    }

    const obj = event.data?.object ?? {};

    if (event.type === "checkout.session.completed") {
        const meta = obj.metadata as Record<string, string> | undefined;
        const email = meta?.email || (obj.client_reference_id as string | undefined);
        const plan = meta?.plan;
        const quotas = planQuotas(plan);
        if (email && quotas) {
            await updateUserPlan(email, plan as string, quotas.minutes, quotas.chars);
        }
    } else if (event.type === "customer.subscription.deleted") {
        const email = (obj.metadata as Record<string, string> | undefined)?.email;
        if (email) {
            const free = planQuotas("free")!;
            await updateUserPlan(email, "free", free.minutes, free.chars);
        }
    }
    // other event types: acknowledge so Stripe stops retrying

    return NextResponse.json({ received: true });
}
