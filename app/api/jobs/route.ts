/**
 * GET /api/jobs — the last 20 jobs run with YOUR key (dashboard job history).
 * Works with BOTH auth methods (session cookie or Bearer key).
 *
 * -> 200 { key_prefix, jobs: [ {job_id, kind, mode, status, minutes?, chars?,
 *          error?, created_at, done_at?} ] }  newest first.
 *
 * Results stay re-fetchable for 7 days via GET /api/jobs/<job_id>.
 */
import { NextRequest } from "next/server";
import { authAny, json, getJobIndex } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const { row, response } = await authAny(req);
    if (response) return response;

    const jobs = await getJobIndex(row!.id);
    return json({ key_prefix: row!.key_prefix, jobs });
}
