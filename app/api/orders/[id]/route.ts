import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { calls, orders, suppliers, tasks } from "@/lib/db/schema";
import { promiseHistory } from "@/lib/promises";
import { trustFor } from "@/lib/trust";
import { computeImpact } from "@/lib/impact";
import { roleConfig } from "@/lib/business";

export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[id]">) {
  await connection();
  const id = Number((await ctx.params).id);
  const db = getDb();
  const row = db.select().from(orders).innerJoin(suppliers, eq(orders.supplierId, suppliers.id)).where(eq(orders.id, id)).get();
  if (!row) return Response.json({ error: "Order not found" }, { status: 404 });
  const history = db.select().from(calls).where(eq(calls.supplierId, row.suppliers.id)).orderBy(desc(calls.id)).all()
    .filter((c) => c.orderIds.includes(id));
  const openTasks = db.select().from(tasks).where(eq(tasks.orderId, id)).orderBy(desc(tasks.id)).all();
  const trust = row.suppliers.role === "supplier" ? trustFor(row.suppliers.id) : null;
  const impact = computeImpact(row.orders, roleConfig(row.suppliers.business, row.suppliers.role).impact, trust);
  return Response.json({ order: row.orders, supplier: row.suppliers, calls: history, tasks: openTasks, promises: promiseHistory([id]), trust, impact });
}
