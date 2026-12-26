/**
 * POST /api/upload — stream an audio file into R2 (awaaz-uploads bucket).
 *
 *   PUT-style POST: raw file bytes as the request body
 *   Headers: X-Filename (original name), Content-Type, Content-Length
 *   Auth: Bearer API key OR dashboard session cookie
 *   Cap: 95 MB (Workers request body limit is 100 MB)
 *
 * -> { audio_url: "https://awaazen.com/api/files/<uuid>", bytes, filename }
 *
 * The returned audio_url is publicly reachable but unguessable (UUID v4);
 * pass it to /api/transcribe as audio_url (async mode for long files).
 * Streams via FixedLengthStream so the Worker never buffers the whole file.
 */
import { NextRequest } from "next/server";
import { authAny, json, err, env } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 95 * 1024 * 1024;

// Workers runtime global (type only — not executed at build time)
declare const FixedLengthStream: new (
    expectedLength: number,
) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };

export async function POST(req: NextRequest) {
    const { response } = await authAny(req);
    if (response) return response;

    const filename = (req.headers.get("x-filename") ?? "upload.bin").slice(0, 200);
    const contentType = req.headers.get("content-type") ?? "application/octet-stream";
    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (!contentLength) return err("Content-Length header required", 400);
    if (contentLength > MAX_UPLOAD_BYTES) {
        return err(`file too large: ${contentLength} bytes (cap ${MAX_UPLOAD_BYTES})`, 413);
    }
    if (!req.body) return err("request body (file bytes) is required", 400);

    const uploads = env().UPLOADS;
    if (!uploads) return err("UPLOADS bucket not bound on this worker", 503);

    const id = crypto.randomUUID();
    const fixed = new FixedLengthStream(contentLength);
    const pipe = (req.body as ReadableStream<Uint8Array>).pipeTo(fixed.writable);
    pipe.catch(() => {}); // surfaced via put() failure; avoid unhandled rejection

    try {
        await uploads.put(id, fixed.readable, {
            httpMetadata: { contentType },
            customMetadata: { filename },
        });
    } catch (exc) {
        return err(`upload failed: ${(exc as Error).message}`, 500);
    }
    try {
        await pipe;
    } catch {
        /* client aborted mid-stream after object write */
    }

    const origin = new URL(req.url).origin;
    return json({
        audio_url: `${origin}/api/files/${id}`,
        bytes: contentLength,
        filename,
    });
}
