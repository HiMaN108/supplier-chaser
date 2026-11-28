import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import { canPlaceRealCalls } from "@/lib/providers";

const Body = z.object({
  suppliers: z.array(z.object({ supplierId: z.number().int(), orderIds: z.array(z.number().int()).min(1) })).min(1),
});

// Queues one call per supplier. The call engine (Phase 2) picks them up.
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
  return Response.json({ batchId, callIds: ids, realCall: realAvailable });
}
