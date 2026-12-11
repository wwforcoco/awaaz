/** Admin: revoke a customer key by id. */
import { NextRequest } from "next/server";
import { isAdmin, json, err, revokeKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    if (!isAdmin(req)) return err("forbidden: admin key required", 403);
    let body: Record<string, unknown>;
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return err("invalid JSON body", 400);
    }
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) return err("id is required", 400);
    const ok = await revokeKey(id);
    return ok ? json({ ok: true, id, status: "revoked" }) : err("key not found", 404);
}
