import "server-only";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "../db/client";
import { calls, orders, suppliers, type Language, type OrderStatus } from "../db/schema";
import { diffDays, formatDate } from "../dates";
import { roleConfig, type BusinessId, type ContactRole } from "../business";
import { trustScores } from "../trust";
import { computeImpact, formatStake } from "../impact";
import { formatDuration, minutesSaved } from "../time-saved";

export type BatchCall = {
  id: number;
  state: string;
  mode: "real" | "simulated";
  supplier: { id: number; name: string; city: string; language: Language; reliabilityScore: number; business: BusinessId; role: ContactRole };
  poNumbers: string[];
  transcript: { speaker: "agent" | "supplier"; text: string; textEn?: string; at: string }[];
  extracted: { status: OrderStatus; promisedDate: string | null; quantityReady: number | null; reason: string | null; confidence: number; quote: string | null; needsHuman: boolean } | null;
  startedAt: string | null;
  endedAt: string | null;
};

export function getBatchCalls(batchId: string): BatchCall[] {
  const db = getDb();
  const rows = db.select().from(calls).innerJoin(suppliers, eq(calls.supplierId, suppliers.id)).where(eq(calls.batchId, batchId)).all();
  const orderIds = rows.flatMap((r) => r.calls.orderIds);
  const pos = new Map(
    orderIds.length ? db.select({ id: orders.id, po: orders.poNumber }).from(orders).where(inArray(orders.id, orderIds)).all().map((o) => [o.id, o.po]) : [],
  );
  return rows
    .map(({ calls: c, suppliers: s }) => ({
      id: c.id,
      state: c.state,
      mode: c.mode,
      supplier: { id: s.id, name: s.name, city: s.city, language: s.language, reliabilityScore: s.reliabilityScore, business: s.business, role: s.role },
      poNumbers: c.orderIds.map((id) => pos.get(id) ?? `#${id}`),
      transcript: c.transcript,
      extracted: c.extracted ?? null,
      startedAt: c.startedAt,
      endedAt: c.endedAt,
    }))
    .sort((a, b) => a.id - b.id);
}

const FINISHED = new Set(["done", "no_answer", "failed"]);

/** Spoken summary for a finished (or running) batch, in the buyer's language. */
export function batchSummary(batchId: string, language: Language) {
  const list = getBatchCalls(batchId);
  const finished = list.filter((c) => FINISHED.has(c.state) && (c.extracted || c.state === "failed"));
  const done = list.length > 0 && finished.length === list.length;

  // Count by order, using the orders' current status.
  const db = getDb();
  const ids = db.select({ orderIds: calls.orderIds }).from(calls).where(eq(calls.batchId, batchId)).all().flatMap((c) => c.orderIds);
  const batchOrders = ids.length
    ? db.select().from(orders).innerJoin(suppliers, eq(orders.supplierId, suppliers.id)).where(inArray(orders.id, ids)).all()
    : [];
  const counts = { dispatched: 0, confirmed: 0, delayed: 0, unclear: 0, no_answer: 0, pending: 0 } as Record<OrderStatus, number>;
  for (const r of batchOrders) counts[r.orders.status]++;

  // The worst delay gets called out by name.
  const worst = batchOrders
    .filter((r) => r.orders.status === "delayed" && r.orders.promisedDate)
    .map((r) => ({ r, late: diffDays(r.orders.promisedDate!, r.orders.dueDate) }))
    .sort((a, b) => b.late - a.late)[0];
  const humans = list.filter((c) => c.extracted?.needsHuman).map((c) => c.supplier.name);

  const hi = language === "hi" || language === "mr";
  const first = batchOrders[0]?.suppliers;
  const role = roleConfig(first?.business ?? "auto", first?.role ?? "supplier");
  const words = role.labels[hi ? "hi" : "en"];
  const keys: OrderStatus[] = ["dispatched", "confirmed", "delayed", "unclear", "no_answer"];
  const tally = keys.filter((k) => counts[k] > 0 || k === "confirmed").map((k) => `${counts[k]} ${words[k].toLowerCase()}`).join(", ");
  const parts: string[] = [hi ? `${tally}।` : `${tally}.`];
  // Customers who skip or reschedule aren't "late"; only call out supplier delays.
  const showWorst = worst && role.variant === "supply";
  // A "confirmed" from a supplier who usually slips is worth a warning.
  const trust = role.variant === "supply" ? trustScores() : new Map();
  const late = new Set(batchOrders.filter((r) => r.orders.status === "delayed").map((r) => r.suppliers.id));
  const shaky = [
    ...new Map(
      batchOrders
        .filter((r) => r.orders.status === "confirmed" && trust.get(r.suppliers.id)?.tier === "risky" && !late.has(r.suppliers.id))
        .map((r) => [r.suppliers.id, r.suppliers.name]),
    ).values(),
  ];
  // What is still at stake after the calls, and the biggest single item.
  const stakes = role.impact.kind === "stock"
    ? batchOrders
        .map((r) => ({ r, i: computeImpact(r.orders, role.impact, trust.get(r.suppliers.id)) }))
        .filter(({ i }) => i.atStake > 0)
        .sort((a, b) => b.i.atStake - a.i.atStake)
    : [];
  const total = stakes.reduce((s, x) => s + x.i.atStake, 0);
  if (stakes.length) {
    const top = stakes[0];
    parts.push(
      hi
        ? `अभी भी ${formatStake(total, role.impact.unit)} दाँव पर है। सबसे बड़ा: ${top.r.orders.poNumber}, ${top.i.headline}।`
        : `Still at stake: ${formatStake(total, role.impact.unit)}. Biggest: ${top.r.orders.poNumber}, ${top.i.headline}.`,
    );
  }
  if (hi) {
    if (shaky.length) parts.push(`${shaky.join(", ")} ने कन्फ़र्म किया है, पर ये अक्सर लेट करते हैं, नज़र रखिए।`);
    if (showWorst) parts.push(`${worst.r.suppliers.name} का ${worst.r.orders.poNumber} ${worst.late} दिन लेट है, अब ${formatDate(worst.r.orders.promisedDate)} को आएगा${worst.r.orders.delayReason ? ` — कारण: ${worst.r.orders.delayReason}` : ""}।`);
    if (humans.length) parts.push(`${humans.join(", ")} से तुरंत बात करनी है।`);
  } else {
    if (shaky.length) parts.push(`${shaky.join(", ")} confirmed, but they usually run late, so keep an eye on it.`);
    if (showWorst) parts.push(`${worst.r.suppliers.name}${worst.r.suppliers.name.endsWith("s") ? "'" : "'s"} ${worst.r.orders.poNumber} is ${worst.late} day${worst.late === 1 ? "" : "s"} late, now expected ${formatDate(worst.r.orders.promisedDate)}${worst.r.orders.delayReason ? ` (${worst.r.orders.delayReason})` : ""}.`);
    if (humans.length) parts.push(`${humans.join(", ")} need${humans.length === 1 ? "s" : ""} a call back from you.`);
  }

  // The time this round saved a person, as an estimate.
  const answered = list.filter((c) => c.state === "done").length;
  const saved = minutesSaved(answered, list.filter((c) => c.state === "no_answer").length);
  if (done && saved > 0) parts.push(hi ? `इस राउंड में आपके लगभग ${formatDuration(saved, "hi")} बचे।` : `This round saved you about ${formatDuration(saved)}.`);

  return { done, total: list.length, finished: finished.length, counts, say: parts.join(" ") };
}
