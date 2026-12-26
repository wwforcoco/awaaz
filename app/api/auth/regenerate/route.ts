/**
 * POST /api/auth/regenerate — dashboard action (session required).
 * Revokes the account's current API key and issues a new one (same email,
 * same quotas). Returns the FULL new key exactly once.
 */
import { NextRequest } from "next/server";
import { err, json, getSessionEmail, getUser, regenerateUserKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const email = await getSessionEmail(req);
    if (!email) return err("sign in to the dashboard first", 401);
    const user = await getUser(email);
    if (!user || user.status !== "active") return err("account not found", 404);

    try {
        const { user: updated, fullKey } = await regenerateUserKey(user);
        return json({ email: updated.email, key: fullKey, key_prefix: updated.key_prefix, plan: updated.plan });
    } catch (exc) {
        return err(`regenerate failed: ${(exc as Error).message}`, 500);
    }
}
