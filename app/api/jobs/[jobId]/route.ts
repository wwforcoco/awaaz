/**
 * GET /api/jobs/<job_id> — re-fetch a job's result from the dashboard.
 * Works with BOTH auth methods (session cookie or Bearer key).
 *
 * Ownership: the job must appear in the key's job history index, else 404.
 * Results are kept 7 days; after that the history row remains but the output
 * is gone (available: false).
 *
 * -> 200 { job_id, ..., output: {...}, available: true }
 * -> 200 { job_id, ..., output: null, available: false, note }   (expired/running)
 * -> 404 unknown job for this key
 */
import { NextRequest } from "next/server";
import { authAny, json, err, getJobIndex, getJobResult } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ jobId: string }> },
) {
    const { row, response } = await authAny(req);
    if (response) return response;
    const { jobId } = await params;

    const entry = (await getJobIndex(row!.id)).find((j) => j.job_id === jobId);
    if (!entry) return err("no such job for this API key (jobs are visible to the key that ran them)", 404);

    const result = await getJobResult(jobId);
    if (!result) {
        const pending = !entry.done_at;
        return json({
            ...entry,
            output: null,
            available: false,
            note: pending
                ? "job has not finished yet — poll /api/transcribe?job_id=... or check back later"
                : "result expired (kept 7 days) or was too large to snapshot",
        });
    }

    return json({ ...entry, status: result.status || entry.status, output: result.output, available: true });
}
