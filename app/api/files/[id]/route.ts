/**
 * GET /api/files/<uuid> — serve an uploaded audio file from R2.
 *
 * Public-but-unguessable (UUID v4): this is what the RunPod GPU worker
 * downloads when transcribing a customer-uploaded file.
 */
import { NextRequest } from "next/server";
import { err, env } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const { id } = await params;
    if (!UUID_RE.test(id)) return err("not found", 404);

    const uploads = env().UPLOADS;
    if (!uploads) return err("UPLOADS bucket not bound", 503);

    const obj = await uploads.get(id);
    if (!obj) return err("not found", 404);

    const filename = obj.customMetadata?.filename ?? "audio";
    return new Response(obj.body, {
        headers: {
            "Content-Type": obj.httpMetadata?.contentType ?? "application/octet-stream",
            "Content-Disposition": `inline; filename="${filename.replace(/"/g, "")}"`,
            "Cache-Control": "private, max-age=3600",
        },
    });
}
