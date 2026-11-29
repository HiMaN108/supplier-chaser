import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "./db/client";
import { orders, suppliers, type Order, type OrderStatus, type Supplier } from "./db/schema";
import { todayISO } from "./dates";
import { isAtRisk, isDueSoonUnconfirmed, OPEN_STATUSES } from "./order-filters";
import type { BusinessId, ContactRole } from "./business";
import { brokenCounts } from "./promises";
import { trustScores } from "./trust";
import type { Trust } from "./trust-rules";
import { computeImpact, type Impact } from "./impact";
import { roleConfig } from "./business";

export { isAtRisk };

export type OrderWithSupplier = Order & { supplier: Supplier; brokenPromises: number; trust: Trust | null; impact: Impact };

export type Scope = { business: BusinessId; role: ContactRole };

/** Orders (or bookings) for one business and one side of it, soonest first. */
export function listOrders(scope?: Scope): OrderWithSupplier[] {
  const db = getDb();
  const rows = db
    .select()
    .from(orders)
    .innerJoin(suppliers, eq(orders.supplierId, suppliers.id))
    .where(scope ? and(eq(suppliers.business, scope.business), eq(suppliers.role, scope.role)) : undefined)
    .orderBy(asc(orders.dueDate))
    .all();
  const broken = brokenCounts();
  const trust = trustScores();
  return rows.map((r) => {
    const t = trust.get(r.suppliers.id) ?? null;
    const impact = computeImpact(r.orders, roleConfig(r.suppliers.business, r.suppliers.role).impact, t);
    return { ...r.orders, supplier: r.suppliers, brokenPromises: broken.get(r.orders.id) ?? 0, trust: t, impact };
  });
}

export type Summary = {
  total: number;
  open: number;
  byStatus: Record<OrderStatus, number>;
  dueThisWeekUnconfirmed: number;
  atRisk: number;
  /** Total at stake across open orders, in the tab's unit. */
  atStake: number;
};

export function getSummary(list: (Order & { trust?: Trust | null; impact?: Impact })[] = listOrders()): Summary {
  const today = todayISO();
  const byStatus = {
    pending: 0, confirmed: 0, dispatched: 0, delayed: 0, unclear: 0, no_answer: 0,
  } as Record<OrderStatus, number>;
  for (const o of list) byStatus[o.status]++;

  return {
    total: list.length,
    open: list.filter((o) => OPEN_STATUSES.includes(o.status)).length,
    byStatus,
    dueThisWeekUnconfirmed: list.filter((o) => isDueSoonUnconfirmed(o, today)).length,
    atRisk: list.filter((o) => isAtRisk(o, today)).length,
    atStake: list.reduce((sum, o) => sum + (o.impact?.atStake ?? 0), 0),
  };
}
