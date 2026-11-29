import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, type DB } from "./db/client";
import { orders, promises, type CallExtraction, type Order } from "./db/schema";
import { formatDate, todayISO } from "./dates";
import { effectiveStatus, type PromiseView } from "./promise-rules";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

/** Every promise made about these orders, oldest first, with overdue ones shown as broken. */
export function promiseHistory(orderIds: number[]): PromiseView[] {
  if (!orderIds.length) return [];
  const db = getDb();
  const dispatched = new Set(
    db.select({ id: orders.id }).from(orders).where(and(inArray(orders.id, orderIds), eq(orders.status, "dispatched"))).all().map((o) => o.id),
  );
  const today = todayISO();
  return db
    .select()
    .from(promises)
    .where(inArray(promises.orderId, orderIds))
    .orderBy(asc(promises.madeAt), asc(promises.id))
    .all()
    .map((p) => ({ ...p, status: effectiveStatus(p, { dispatched: dispatched.has(p.orderId), today }) }));
}

/** Broken-promise count per order (for the order list). */
export function brokenCounts(): Map<number, number> {
  const db = getDb();
  const dispatched = new Set(db.select({ id: orders.id }).from(orders).where(eq(orders.status, "dispatched")).all().map((o) => o.id));
  const today = todayISO();
  const out = new Map<number, number>();
  for (const p of db.select().from(promises).all()) {
    if (effectiveStatus(p, { dispatched: dispatched.has(p.orderId), today }) === "broken") out.set(p.orderId, (out.get(p.orderId) ?? 0) + 1);
  }
  return out;
}

/** The latest broken promise on these orders: what the assistant brings up on the next call. */
export function lastBrokenPromise(orderIds: number[]): PromiseView | null {
  return promiseHistory(orderIds).filter((p) => p.status === "broken").at(-1) ?? null;
}

/** Lines for the AI prompt: what was promised before and what happened. */
export function promiseContext(callOrders: Pick<Order, "id" | "poNumber">[]): string[] {
  const refs = new Map(callOrders.map((o) => [o.id, o.poNumber]));
  return promiseHistory(callOrders.map((o) => o.id)).map(
    (p) =>
      `- ${formatDate(p.madeAt.slice(0, 10))}: promised ${formatDate(p.promisedDate)} for ${refs.get(p.orderId)} → ${p.status}${p.note ? ` (${p.note})` : ""}${p.quote ? `; they said "${p.quote}"` : ""}`,
  );
}

/**
 * After a call: close the earlier promises on these orders and record the new one.
 * Suppliers can break a promise; customers and patients only change plans.
 */
export function settlePromises(
  tx: Tx,
  args: { callId: number; supplierId: number; orders: Order[]; result: CallExtraction; isSupplier: boolean; now: string },
) {
  const { result, now } = args;
  const today = todayISO();
  const newDate = result.promisedDate && (result.status === "confirmed" || result.status === "delayed" || result.status === "dispatched") ? result.promisedDate : null;

  for (const o of args.orders) {
    const open = tx.select().from(promises).where(and(eq(promises.orderId, o.id), eq(promises.status, "open"))).all();
    let reconfirmed = false;

    for (const p of open) {
      let status: "kept" | "broken" | "replaced" | null = null;
      let note: string | null = null;
      if (args.isSupplier && result.status === "dispatched") {
        status = today <= p.promisedDate ? "kept" : "broken";
        note = status === "broken" ? "dispatched late" : null;
      } else if (newDate === p.promisedDate) {
        reconfirmed = true; // same date again: the promise stands
      } else if (args.isSupplier && p.promisedDate < today) {
        status = "broken";
        note = newDate ? `date passed; now ${formatDate(newDate)}` : "date passed";
      } else if (newDate && newDate > p.promisedDate) {
        status = args.isSupplier ? "broken" : "replaced";
        note = `${args.isSupplier ? "slipped" : "moved"} to ${formatDate(newDate)}`;
      } else if (newDate) {
        status = "replaced";
        note = `brought forward to ${formatDate(newDate)}`;
      }
      if (status) tx.update(promises).set({ status, note, resolvedAt: now }).where(eq(promises.id, p.id)).run();
    }

    if (newDate && !reconfirmed && result.status !== "dispatched") {
      tx.insert(promises)
        .values({
          orderId: o.id,
          supplierId: args.supplierId,
          callId: args.callId,
          promisedDate: newDate,
          quantity: null,
          quote: result.quote,
          status: "open",
          madeAt: now,
        })
        .run();
    }
  }
}
