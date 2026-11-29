import "server-only";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "./db/client";
import { calls, orders, promises, suppliers } from "./db/schema";
import { diffDays, todayISO } from "./dates";
import { effectiveStatus } from "./promise-rules";
import { computeTrust, type Trust } from "./trust-rules";

/** Trust score for every supplier (customers and patients aren't scored). */
export function trustScores(): Map<number, Trust> {
  const db = getDb();
  const today = todayISO();
  const list = db.select().from(suppliers).where(eq(suppliers.role, "supplier")).all();
  if (!list.length) return new Map();
  const ids = list.map((s) => s.id);

  const dispatched = new Set(db.select({ id: orders.id }).from(orders).where(eq(orders.status, "dispatched")).all().map((o) => o.id));
  const allPromises = db.select().from(promises).where(inArray(promises.supplierId, ids)).all();
  const finished = db
    .select({ supplierId: calls.supplierId, state: calls.state })
    .from(calls)
    .where(inArray(calls.supplierId, ids))
    .all()
    .filter((c) => c.state === "done" || c.state === "no_answer");

  const out = new Map<number, Trust>();
  for (const s of list) {
    const mine = allPromises.filter((p) => p.supplierId === s.id);
    let kept = 0;
    let broken = 0;
    let open = 0;
    const slipDays: number[] = [];
    for (const p of mine) {
      const status = effectiveStatus(p, { dispatched: dispatched.has(p.orderId), today });
      if (status === "kept") kept++;
      if (status === "open") open++;
      if (status !== "broken") continue;
      broken++;
      // How late it ran: to the next date they gave for the same order, else to when it closed, else to today.
      const next = mine.filter((q) => q.orderId === p.orderId && q.madeAt > p.madeAt).sort((a, b) => a.madeAt.localeCompare(b.madeAt))[0];
      const until = next?.promisedDate ?? p.resolvedAt?.slice(0, 10) ?? today;
      slipDays.push(Math.max(1, diffDays(until, p.promisedDate)));
    }
    const mineCalls = finished.filter((c) => c.supplierId === s.id);
    out.set(
      s.id,
      computeTrust({
        prior: s.reliabilityScore,
        kept,
        broken,
        open,
        slipDays,
        calls: mineCalls.length,
        answered: mineCalls.filter((c) => c.state === "done").length,
      }),
    );
  }
  return out;
}

export function trustFor(supplierId: number): Trust | null {
  return trustScores().get(supplierId) ?? null;
}
