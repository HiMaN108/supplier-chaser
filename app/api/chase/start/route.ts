import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { calls } from "@/lib/db/schema";
import { canPlaceRealCalls } from "@/lib/providers";
import { runBatch } from "@/lib/calls/engine";
import { markRulesOnly } from "@/lib/ai/mode";
import { isPhoneOnline } from "@/lib/calls/live";

const Body = z.object({
  suppliers: z.array(z.object({ supplierId: z.number().int(), orderIds: z.array(z.number().int()).min(1) })).min(1),
  // "AI off" on the dashboard: this batch runs on rules only.
  ai: z.boolean().default(true),
});

// Queues one call per supplier and starts the call engine in the background.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const db = getDb();
  const batchId = randomUUID();
  if (!parsed.data.ai) markRulesOnly(batchId);
  const twilio = canPlaceRealCalls();
  // A supplier with the /supplier phone page open gets a live call; it rings first.
  const list = [...parsed.data.suppliers].sort((a, b) => Number(isPhoneOnline(b.supplierId)) - Number(isPhoneOnline(a.supplierId)));
  const ids = db.transaction((tx) =>
    list.map((s, i) =>
      tx
        .insert(calls)
        .values({
          batchId,
          supplierId: s.supplierId,
          orderIds: s.orderIds,
          // Live: the supplier's phone page is open. Otherwise the first supplier gets the Twilio call when configured.
          mode: isPhoneOnline(s.supplierId) || (twilio && i === 0) ? "real" : "simulated",
          state: "queued",
        })
        .returning({ id: calls.id })
        .get().id,
    ),
  );
  const realCall = list.some((s, i) => isPhoneOnline(s.supplierId) || (twilio && i === 0));
  // The server is long-running (Docker), so the batch keeps going after we respond.
  void runBatch(batchId);
  return Response.json({ batchId, callIds: ids, realCall });
}
