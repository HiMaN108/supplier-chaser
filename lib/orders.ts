import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "./db/client";
import { orders, suppliers, type Order, type OrderStatus, type Supplier } from "./db/schema";
import { diffDays, todayISO } from "./dates";

export type OrderWithSupplier = Order & { supplier: Supplier };

export function listOrders(): OrderWithSupplier[] {
  const db = getDb();
  const rows = db
    .select()
    .from(orders)
    .innerJoin(suppliers, eq(orders.supplierId, suppliers.id))
    .orderBy(asc(orders.dueDate))
    .all();
  return rows.map((r) => ({ ...r.orders, supplier: r.suppliers }));
}

export type Summary = {
  total: number;
  open: number;
  byStatus: Record<OrderStatus, number>;
  dueThisWeekUnconfirmed: number;
  atRisk: number;
};

const OPEN: OrderStatus[] = ["pending", "confirmed", "delayed", "unclear", "no_answer"];

/** Delayed or unclear, or past due without dispatch. */
export function isAtRisk(o: Order, today = todayISO()): boolean {
  if (o.status === "dispatched") return false;
  if (o.status === "delayed" || o.status === "unclear" || o.status === "no_answer") return true;
  return diffDays(o.dueDate, today) < 0;
}

export function getSummary(list: Order[] = listOrders()): Summary {
  const today = todayISO();
  const byStatus = {
    pending: 0, confirmed: 0, dispatched: 0, delayed: 0, unclear: 0, no_answer: 0,
  } as Record<OrderStatus, number>;
  for (const o of list) byStatus[o.status]++;

  return {
    total: list.length,
    open: list.filter((o) => OPEN.includes(o.status)).length,
    byStatus,
    dueThisWeekUnconfirmed: list.filter((o) => {
      const d = diffDays(o.dueDate, today);
      return d <= 7 && (o.status === "pending" || o.status === "unclear" || o.status === "no_answer");
    }).length,
    atRisk: list.filter((o) => isAtRisk(o, today)).length,
  };
}
