import "server-only";
import type { Language, OrderStatus } from "./db/schema";
import type { Intent } from "./ai/intent";
import { isAtRisk, listOrders, type OrderWithSupplier } from "./orders";
import { diffDays, formatDate, todayISO } from "./dates";

// ---------- Types shared with the client ----------

export type PlanSupplier = {
  supplierId: number;
  name: string;
  city: string;
  language: Language;
  orders: { id: number; poNumber: string; item: string; quantity: number; unit: string; dueDate: string; status: OrderStatus }[];
};

export type Plan = {
  suppliers: PlanSupplier[];
  orderCount: number;
  reportBy: string | null;
  lateThresholdDays: number | null;
  filterLabel: string;
};

export type AssistantReply =
  | { kind: "plan"; say: string; plan: Plan }
  | { kind: "answer"; say: string; orderIds?: number[] }
  | { kind: "choose"; say: string; options: { supplierId: number; name: string; city: string }[]; intent: Intent }
  | { kind: "confirm" }
  | { kind: "cancel"; say: string }
  | { kind: "not_understood"; say: string };

// ---------- Reply text (Hindi in Devanagari for natural TTS; English otherwise) ----------

type L = "hi" | "en";
const lang = (l: Language): L => (l === "hi" || l === "mr" ? "hi" : "en");

const T = {
  plan: (l: L, s: number, o: number, by: string | null) =>
    l === "hi"
      ? `${s} सप्लायर, ${o} ऑर्डर। मैं अभी इन्हें कॉल करती हूँ${by ? ` और ${by} बजे तक समरी दूँगी` : ""}। शुरू करूँ?`
      : `${s} supplier${s === 1 ? "" : "s"}, ${o} order${o === 1 ? "" : "s"}. I'll call them now${by ? ` and give you a summary by ${by}` : ""}. Shall I start?`,
  planSingle: (l: L, name: string, pos: string) =>
    l === "hi" ? `${name} को ${pos} के बारे में कॉल करूँ? सही है?` : `Call ${name} about ${pos}. Correct?`,
  nothing: (l: L) =>
    l === "hi" ? "इस फ़िल्टर में कोई ऑर्डर नहीं मिला जिसे फ़ॉलो-अप करना हो।" : "No orders match that, so there's nobody to call.",
  choose: (l: L, name: string, n: number) =>
    l === "hi" ? `"${name}" नाम के ${n} सप्लायर हैं। कौन सा?` : `I found ${n} suppliers called "${name}". Which one?`,
  noSupplier: (l: L, name: string) =>
    l === "hi" ? `"${name}" नाम का कोई सप्लायर नहीं मिला।` : `I couldn't find a supplier called "${name}".`,
  risky: (l: L, items: string[]) =>
    items.length === 0
      ? l === "hi" ? "अभी कोई ऑर्डर रिस्क में नहीं है।" : "No orders are at risk right now."
      : l === "hi"
        ? `${items.length} ऑर्डर रिस्क में हैं: ${items.join("; ")}।`
        : `${items.length} order${items.length === 1 ? " is" : "s are"} at risk: ${items.join("; ")}.`,
  summary: (l: L, c: Record<OrderStatus, number>) =>
    l === "hi"
      ? `${c.dispatched} डिस्पैच, ${c.confirmed} कन्फ़र्म, ${c.delayed} लेट, ${c.unclear} अस्पष्ट, ${c.no_answer} ने जवाब नहीं दिया, ${c.pending} पेंडिंग।`
      : `${c.dispatched} dispatched, ${c.confirmed} confirmed, ${c.delayed} delayed, ${c.unclear} unclear, ${c.no_answer} no answer, ${c.pending} pending.`,
  status: (l: L, o: OrderWithSupplier) => {
    const s = STATUS_WORD[l][o.status];
    const when = o.promisedDate ? (l === "hi" ? `, वादा ${formatDate(o.promisedDate)}` : `, promised ${formatDate(o.promisedDate)}`) : "";
    return `${o.poNumber} (${o.supplier.name}): ${s}${when}`;
  },
  notFound: (l: L, pos: string) => (l === "hi" ? `${pos} नहीं मिला।` : `I couldn't find ${pos}.`),
  whatsappLater: (l: L, n: number) =>
    l === "hi" ? `${n} सप्लायर को WhatsApp मैसेज तैयार है। (WhatsApp फ़ीचर जल्द आ रहा है।)` : `WhatsApp messages for ${n} supplier${n === 1 ? "" : "s"} are ready. (WhatsApp sending arrives in the next build.)`,
  cancel: (l: L) => (l === "hi" ? "ठीक है, रोक दिया।" : "Okay, cancelled."),
  notUnderstood: (l: L) =>
    l === "hi"
      ? "माफ़ कीजिए, समझ नहीं पाई। जैसे बोलिए: \"इस हफ़्ते के पेंडिंग ऑर्डर वाले सप्लायर को कॉल करो\"।"
      : "Sorry, I didn't get that. Try: \"Call suppliers for unconfirmed orders due this week.\"",
};

const STATUS_WORD: Record<L, Record<OrderStatus, string>> = {
  hi: { pending: "पेंडिंग", confirmed: "कन्फ़र्म", dispatched: "डिस्पैच हो गया", delayed: "लेट", unclear: "अस्पष्ट", no_answer: "जवाब नहीं" },
  en: { pending: "pending", confirmed: "confirmed", dispatched: "dispatched", delayed: "delayed", unclear: "unclear", no_answer: "no answer" },
};

// ---------- Matching ----------

const UNCONFIRMED: OrderStatus[] = ["pending", "unclear", "no_answer"];

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9ऀ-ൿ ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Suppliers whose company or contact name contains every spoken word. */
export function matchSuppliers(name: string, orders: OrderWithSupplier[]) {
  const words = norm(name).split(" ").filter((w) => w.length > 1 && !["ji", "bhai", "sir", "industries"].includes(w));
  const seen = new Map<number, OrderWithSupplier["supplier"]>();
  for (const o of orders) {
    const hay = norm(`${o.supplier.name} ${o.supplier.contactPerson}`);
    if (words.length && words.every((w) => hay.includes(w))) seen.set(o.supplier.id, o.supplier);
  }
  return [...seen.values()];
}

function groupBySupplier(orders: OrderWithSupplier[]): PlanSupplier[] {
  const map = new Map<number, PlanSupplier>();
  for (const o of orders) {
    let s = map.get(o.supplierId);
    if (!s) {
      s = { supplierId: o.supplierId, name: o.supplier.name, city: o.supplier.city, language: o.supplier.language, orders: [] };
      map.set(o.supplierId, s);
    }
    s.orders.push({ id: o.id, poNumber: o.poNumber, item: o.item, quantity: o.quantity, unit: o.unit, dueDate: o.dueDate, status: o.status });
  }
  return [...map.values()];
}

function makePlan(selected: OrderWithSupplier[], intent: Intent, filterLabel: string): AssistantReply {
  const l = lang(intent.replyLanguage);
  if (selected.length === 0) return { kind: "answer", say: T.nothing(l) };
  const suppliers = groupBySupplier(selected);
  const plan: Plan = {
    suppliers,
    orderCount: selected.length,
    reportBy: intent.reportBy,
    lateThresholdDays: intent.lateThresholdDays,
    filterLabel,
  };
  // Read PO numbers back when the plan is small enough to say out loud.
  const say =
    suppliers.length === 1 && selected.length <= 3
      ? T.planSingle(l, suppliers[0].name, selected.map((o) => o.poNumber).join(", "))
      : T.plan(l, suppliers.length, selected.length, intent.reportBy);
  return { kind: "plan", say, plan };
}

// ---------- Main entry ----------

export function respond(intent: Intent, opts: { chosenSupplierId?: number } = {}): AssistantReply {
  const l = lang(intent.replyLanguage);
  const all = listOrders();
  const open = all.filter((o) => o.status !== "dispatched");
  const today = todayISO();

  switch (intent.intent) {
    case "confirm":
      return { kind: "confirm" };
    case "cancel":
      return { kind: "cancel", say: T.cancel(l) };

    case "chase_orders": {
      let selected = open;
      if (intent.poNumbers.length) selected = selected.filter((o) => intent.poNumbers.includes(o.poNumber));
      const statuses = intent.statuses?.length ? intent.statuses : intent.poNumbers.length ? null : UNCONFIRMED;
      if (statuses) selected = selected.filter((o) => statuses.includes(o.status));
      const within = intent.dueWithinDays ?? (intent.poNumbers.length ? null : 7);
      if (within !== null) selected = selected.filter((o) => diffDays(o.dueDate, today) <= within);
      if (intent.supplierName || opts.chosenSupplierId) {
        const r = narrowToSupplier(selected, intent, opts.chosenSupplierId, all);
        if (!Array.isArray(r)) return r;
        selected = r;
      }
      const label = [
        within !== null ? `due within ${within} days` : null,
        statuses ? statuses.join(" / ") : null,
        intent.poNumbers.length ? intent.poNumbers.join(", ") : null,
      ].filter(Boolean).join(" · ");
      return makePlan(selected, intent, label || "selected orders");
    }

    case "recall_supplier": {
      if (!intent.supplierName && !opts.chosenSupplierId) return { kind: "not_understood", say: T.notUnderstood(l) };
      const r = narrowToSupplier(open, intent, opts.chosenSupplierId, all);
      if (!Array.isArray(r)) return r;
      return makePlan(r, intent, "call again");
    }

    case "send_whatsapp": {
      const statuses = intent.statuses?.length ? intent.statuses : (["delayed", "unclear", "no_answer"] as OrderStatus[]);
      const selected = open.filter((o) => statuses.includes(o.status));
      const n = new Set(selected.map((o) => o.supplierId)).size;
      return { kind: "answer", say: T.whatsappLater(l, n), orderIds: selected.map((o) => o.id) };
    }

    case "list_risky": {
      const risky = all.filter((o) => isAtRisk(o, today));
      return { kind: "answer", say: T.risky(l, risky.map((o) => T.status(l, o))), orderIds: risky.map((o) => o.id) };
    }

    case "order_status": {
      let found = intent.poNumbers.length ? all.filter((o) => intent.poNumbers.includes(o.poNumber)) : [];
      if (!found.length && (intent.supplierName || opts.chosenSupplierId)) {
        const r = narrowToSupplier(all, intent, opts.chosenSupplierId, all);
        if (!Array.isArray(r)) return r;
        found = r;
      }
      if (!found.length) return { kind: "answer", say: T.notFound(l, intent.poNumbers.join(", ") || intent.supplierName || "") };
      return { kind: "answer", say: found.map((o) => T.status(l, o)).join("। "), orderIds: found.map((o) => o.id) };
    }

    case "summary": {
      const counts = { pending: 0, confirmed: 0, dispatched: 0, delayed: 0, unclear: 0, no_answer: 0 } as Record<OrderStatus, number>;
      for (const o of all) counts[o.status]++;
      return { kind: "answer", say: T.summary(l, counts) };
    }

    default:
      return { kind: "not_understood", say: T.notUnderstood(l) };
  }
}

/** Filter orders to one supplier, or ask which one if the name is ambiguous. */
function narrowToSupplier(
  orders: OrderWithSupplier[],
  intent: Intent,
  chosenSupplierId: number | undefined,
  all: OrderWithSupplier[],
): OrderWithSupplier[] | AssistantReply {
  const l = lang(intent.replyLanguage);
  if (chosenSupplierId) return orders.filter((o) => o.supplierId === chosenSupplierId);
  const name = intent.supplierName ?? "";
  const matches = matchSuppliers(name, all);
  if (matches.length === 0) return { kind: "answer", say: T.noSupplier(l, name) };
  if (matches.length > 1) {
    return {
      kind: "choose",
      say: T.choose(l, name, matches.length),
      options: matches.map((s) => ({ supplierId: s.id, name: s.name, city: s.city })),
      intent,
    };
  }
  return orders.filter((o) => o.supplierId === matches[0].id);
}
