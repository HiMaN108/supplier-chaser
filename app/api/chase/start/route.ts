import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import { canPlaceRealCalls } from "@/lib/providers";
import { runBatch } from "@/lib/calls/engine";

const Body = z.object({
  suppliers: z.array(z.object({ supplierId: z.number().int(), orderIds: z.array(z.number().int()).min(1) })).min(1),
});

// Queues one call per supplier and starts the call engine in the background.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const db = getDb();
  const batchId = randomUUID();
  const realAvailable = canPlaceRealCalls();
  const ids = db.transaction((tx) =>
    parsed.data.suppliers.map((s, i) =>
      tx
        .insert(calls)
        .values({
          batchId,
          supplierId: s.supplierId,
          orderIds: s.orderIds,
          // First supplier gets the real phone call when Twilio is configured.
          mode: realAvailable && i === 0 ? "real" : "simulated",
          state: "queued",
        })
        .returning({ id: calls.id })
        .get().id,
    ),
  );
  // The server is long-running (Docker), so the batch keeps going after we respond.
  void runBatch(batchId);
  return Response.json({ batchId, callIds: ids, realCall: realAvailable });
}
