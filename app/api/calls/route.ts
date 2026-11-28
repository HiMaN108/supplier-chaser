import { connection } from "next/server";
import { desc, isNotNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import { getBatchCalls } from "@/lib/calls/summary";

// GET /api/calls?batchId=...  (defaults to the latest batch)
export async function GET(req: Request) {
  await connection();
  let batchId = new URL(req.url).searchParams.get("batchId");
  if (!batchId) {
    const latest = getDb().select({ b: calls.batchId }).from(calls).where(isNotNull(calls.batchId)).orderBy(desc(calls.id)).limit(1).get();
    batchId = latest?.b ?? null;
  }
  if (!batchId) return Response.json({ batchId: null, calls: [] });
  return Response.json({ batchId, calls: getBatchCalls(batchId) });
}
