import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "./db/client";
import { calls, orders, suppliers, type Language } from "./db/schema";
import { todayISO } from "./dates";
import { minutesSaved } from "./time-saved";
import type { BusinessId } from "./business";

export type DayStats = {
  calls: number;
  answered: number;
  missed: number;
  languages: Language[];
  minutesSaved: number;
  /** Delays found on a call before the order was due: time to react. */
  delaysCaught: number;
  /** People who asked for a person, or patients who need a call back now. */
  callBacks: number;
};

/** What the assistant did today for one business. */
export function todayStats(business: BusinessId, today = todayISO()): DayStats {
  const db = getDb();
  const rows = db
    .select({ state: calls.state, startedAt: calls.startedAt, extracted: calls.extracted, orderIds: calls.orderIds, language: suppliers.language, role: suppliers.role })
    .from(calls)
    .innerJoin(suppliers, eq(calls.supplierId, suppliers.id))
    .where(eq(suppliers.business, business))
    .all()
    .filter((c) => c.startedAt && todayISO(new Date(c.startedAt)) === today && (c.state === "done" || c.state === "no_answer"));

  const due = new Map(db.select({ id: orders.id, dueDate: orders.dueDate }).from(orders).all().map((o) => [o.id, o.dueDate]));
  const answered = rows.filter((c) => c.state === "done").length;
  const missed = rows.length - answered;
  // Only supplier delays: a tiffin customer skipping a day or a patient rescheduling is not a delay.
  const delaysCaught = rows.filter((c) => c.role === "supplier" && c.extracted?.status === "delayed" && c.orderIds.some((id) => (due.get(id) ?? "") >= today)).length;

  return {
    calls: rows.length,
    answered,
    missed,
    languages: [...new Set(rows.filter((c) => c.state === "done").map((c) => c.language))],
    minutesSaved: minutesSaved(answered, missed),
    delaysCaught,
    callBacks: rows.filter((c) => c.extracted?.needsHuman).length,
  };
}
