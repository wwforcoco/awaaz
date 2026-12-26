/**
 * POST /api/stripe/checkout — start a Stripe Checkout session (subscription).
 *
 * Auth: dashboard session cookie (browser) — billing is tied to the account
 * email, so bearer-only API keys cannot upgrade. Body: {"plan": "starter"|"pro"}.
 * Returns {"url": "https://checkout.stripe.com/..."} for the browser to follow.
 *
 * 503 with a clear message until STRIPE_SECRET_KEY is set on the worker
 * (`wrangler secret put STRIPE_SECRET_KEY`), so the UI can degrade gracefully.
 */

import { NextRequest } from "next/server";
import { authAny, getUser, err, json } from "@/lib/auth";
import { isPaidPlan, stripeCreateCheckoutSession } from "@/lib/billing";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const { user, response } = await authAny(req);
    if (response) return response;

    const email = user?.email;
    if (!email) {
        return err("billing is tied to your account email — sign in at /dashboard before upgrading", 403);
    }
    const acct = await getUser(email);
    if (!acct || acct.status !== "active") {
        return err("account not found or disabled", 401);
    }

    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }
    if (!isPaidPlan(body.plan)) {
        return err("plan must be \"starter\" or \"pro\"", 400);
    }

    try {
        const { url } = await stripeCreateCheckoutSession({
            email,
            plan: body.plan,
            origin: "https://awaazen.com",
        });
        return json({ url });
    } catch (exc) {
        const msg = (exc as Error).message;
        if (msg.includes("not configured")) return err(msg, 503);
        return err(`checkout failed: ${msg}`, 502);
    }
}
