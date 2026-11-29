import { connection } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { calls, orders, suppliers } from "@/lib/db/schema";
import { heartbeat } from "@/lib/calls/live";
import { BUSINESSES } from "@/lib/business";

// Polled by the /supplier phone page: marks the phone online and returns an
// incoming call if one is ringing for this contact.
export async function GET(req: Request) {
  await connection();
  const supplierId = Number(new URL(req.url).searchParams.get("supplierId"));
  const db = getDb();
  const all = db
    .select({ id: suppliers.id, name: suppliers.name, contactPerson: suppliers.contactPerson, language: suppliers.language, business: suppliers.business, role: suppliers.role })
    .from(suppliers)
    .all();
  const supplier = all.find((s) => s.id === supplierId);
  if (!supplier) return Response.json({ suppliers: all, supplier: null, ringing: null });

  heartbeat(supplierId);
  const call = db
    .select()
    .from(calls)
    .where(and(eq(calls.supplierId, supplierId), eq(calls.mode, "real"), eq(calls.state, "dialling")))
    .orderBy(desc(calls.id))
    .get();
  const pos = call ? db.select({ id: orders.id, po: orders.poNumber }).from(orders).all().filter((o) => call.orderIds.includes(o.id)).map((o) => o.po) : [];
  return Response.json({
    suppliers: all,
    supplier,
    ringing: call ? { callId: call.id, from: BUSINESSES[supplier.business].name, poNumbers: pos } : null,
  });
}
