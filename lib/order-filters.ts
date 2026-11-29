import type { Order, OrderStatus } from "./db/schema";
import { diffDays, todayISO } from "./dates";
import type { Trust } from "./trust-rules";
import type { Impact } from "./impact";

// Pure order rules, shared by the server summary and the dashboard filters
// so the numbers on the stat cards always match the filtered list.

export type OrderFilter = "all" | "open" | "due7" | "at_risk" | OrderStatus;

export const OPEN_STATUSES: OrderStatus[] = ["pending", "confirmed", "delayed", "unclear", "no_answer"];

type Risky = Pick<Order, "status" | "dueDate"> & { trust?: Pick<Trust, "tier"> | null; impact?: Pick<Impact, "level"> };

/**
 * Delayed, unclear or unanswered, past due without dispatch, "confirmed" by a
 * supplier whose promises usually slip, or arriving after the stock runs out.
 */
export function isAtRisk(o: Risky, today = todayISO()): boolean {
  if (o.status === "dispatched") return false;
  if (o.status === "delayed" || o.status === "unclear" || o.status === "no_answer") return true;
  if (o.status === "confirmed" && o.trust?.tier === "risky") return true;
  if (o.impact?.level === "stops" || o.impact?.level === "stopped") return true;
  return diffDays(o.dueDate, today) < 0;
}

/** Due within 7 days and nobody has a firm answer yet. */
export function isDueSoonUnconfirmed(o: Pick<Order, "status" | "dueDate">, today = todayISO()): boolean {
  return diffDays(o.dueDate, today) <= 7 && (o.status === "pending" || o.status === "unclear" || o.status === "no_answer");
}

export function matchesFilter(o: Risky, filter: OrderFilter, today = todayISO()): boolean {
  switch (filter) {
    case "all":
      return true;
    case "open":
      return OPEN_STATUSES.includes(o.status);
    case "due7":
      return isDueSoonUnconfirmed(o, today);
    case "at_risk":
      return isAtRisk(o, today);
    default:
      return o.status === filter;
  }
}

type Searchable = Pick<Order, "poNumber" | "item"> & { supplier: { name: string; city: string; contactPerson: string } };

/** Case-insensitive match on PO number (with or without "PO-"), supplier, contact, city or item. */
export function matchesQuery(o: Searchable, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [o.poNumber, o.poNumber.replace("PO-", ""), o.item, o.supplier.name, o.supplier.city, o.supplier.contactPerson].join(" ").toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}
