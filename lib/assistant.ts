import "server-only";
import type { Language, OrderStatus } from "./db/schema";
import type { Intent } from "./ai/intent";
import { isAtRisk, listOrders, type OrderWithSupplier, type Scope } from "./orders";
import { refDigits, roleConfig, rolesOf, type ContactRole } from "./business";
import type { Trust } from "./trust-rules";
import { todayStats } from "./stats";
import { formatDuration } from "./time-saved";
import { diffDays, formatDate, todayISO } from "./dates";

// ---------- Types shared with the client ----------

export type PlanSupplier = {
  supplierId: number;
  /** Total at stake on this supplier's orders, in the tab's unit. */
  atStake: number;
  trust: Pick<Trust, "score" | "tier" | "label"> | null;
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

/** Words for the contacts in the current scope ("supplier", "ग्राहक", ...). */
type Nouns = { one: string; many: string; hi: string; items: { one: string; many: string; hi: string }; labels: Record<L, Record<OrderStatus, string>>; example: string };

function nounsFor(scope: Scope): Nouns {
  const r = roleConfig(scope.business, scope.role);
  return { one: r.contact.en.toLowerCase(), many: r.contacts.en.toLowerCase(), hi: r.contact.hi, items: r.items, labels: r.labels, example: r.example };
}

const T = {
  plan: (l: L, n: Nouns, s: number, o: number, by: string | null) =>
    l === "hi"
      ? `${s} ${n.hi}, ${o} ${n.items.hi}। मैं अभी इन्हें कॉल करती हूँ${by ? ` और ${by} बजे तक समरी दूँगी` : ""}। शुरू करूँ?`
      : `${s} ${s === 1 ? n.one : n.many}, ${o} ${o === 1 ? n.items.one : n.items.many}. I'll call them now${by ? ` and give you a summary by ${by}` : ""}. Shall I start?`,
  planSingle: (l: L, name: string, refs: string) =>
    l === "hi" ? `${name} को ${refs} के बारे में कॉल करूँ? सही है?` : `Call ${name} about ${refs}. Correct?`,
  nothing: (l: L) =>
    l === "hi" ? "इस फ़िल्टर में कोई आइटम नहीं मिला जिसे फ़ॉलो-अप करना हो।" : "Nothing matches that, so there's nobody to call.",
  choose: (l: L, n: Nouns, name: string, count: number) =>
    l === "hi" ? `"${name}" नाम के ${count} ${n.hi} हैं। कौन सा?` : `I found ${count} ${n.many} called "${name}". Which one?`,
  noSupplier: (l: L, n: Nouns, name: string) =>
    l === "hi" ? `"${name}" नाम का कोई ${n.hi} नहीं मिला।` : `I couldn't find a ${n.one} called "${name}".`,
  risky: (l: L, items: string[]) =>
    items.length === 0
      ? l === "hi" ? "अभी कुछ भी रिस्क में नहीं है।" : "Nothing is at risk right now."
      : l === "hi"
        ? `${items.length} रिस्क में हैं: ${items.join("; ")}।`
        : `${items.length} at risk: ${items.join("; ")}.`,
  summary: (l: L, n: Nouns, c: Record<OrderStatus, number>) => {
    const w = n.labels[l];
    const keys: OrderStatus[] = ["dispatched", "confirmed", "delayed", "unclear", "no_answer", "pending"];
    return keys.filter((k) => c[k] > 0).map((k) => `${c[k]} ${w[k].toLowerCase()}`).join(", ") + (l === "hi" ? "।" : ".");
  },
  status: (l: L, n: Nouns, o: OrderWithSupplier) => {
    const s = n.labels[l][o.status];
    const when = o.promisedDate ? `, ${formatDate(o.promisedDate)}` : "";
    return `${o.poNumber} (${o.supplier.name}): ${s}${when}`;
  },
  notFound: (l: L, refs: string) => (l === "hi" ? `${refs} नहीं मिला।` : `I couldn't find ${refs}.`),
  whatsappLater: (l: L, n: Nouns, count: number) =>
    l === "hi" ? `${count} ${n.hi} को WhatsApp मैसेज तैयार है। (WhatsApp फ़ीचर जल्द आ रहा है।)` : `WhatsApp messages for ${count} ${count === 1 ? n.one : n.many} are ready. (WhatsApp sending arrives in the next build.)`,
  cancel: (l: L) => (l === "hi" ? "ठीक है, रोक दिया।" : "Okay, cancelled."),
  notUnderstood: (l: L, n: Nouns) =>
    l === "hi" ? `माफ़ कीजिए, समझ नहीं पाई। जैसे बोलिए: "${n.example}"।` : `Sorry, I didn't get that. Try: "${n.example}".`,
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
      s = { supplierId: o.supplierId, atStake: 0, trust: o.trust ? { score: o.trust.score, tier: o.trust.tier, label: o.trust.label } : null, name: o.supplier.name, city: o.supplier.city, language: o.supplier.language, orders: [] };
      map.set(o.supplierId, s);
    }
    s.atStake += o.impact.atStake;
    s.orders.push({ id: o.id, poNumber: o.poNumber, item: o.item, quantity: o.quantity, unit: o.unit, dueDate: o.dueDate, status: o.status });
  }
  // Most at stake first, then the least trusted: they get called while there's still time to act.
  return [...map.values()].sort((a, b) => b.atStake - a.atStake || (a.trust?.score ?? 101) - (b.trust?.score ?? 101));
}

function makePlan(selected: OrderWithSupplier[], intent: Intent, filterLabel: string, n: Nouns): AssistantReply {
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
      : T.plan(l, n, suppliers.length, selected.length, intent.reportBy);
  return { kind: "plan", say, plan };
}

// ---------- Main entry ----------

/** Which side of the business a command is about: what was said, else the open tab. */
export function effectiveRole(intent: Intent, scope: Scope): ContactRole {
  return intent.audience && rolesOf(scope.business).includes(intent.audience) ? intent.audience : scope.role;
}

const sameRef = (refs: string[], ref: string) => refs.some((r) => refDigits(r) === refDigits(ref));

export function respond(intent: Intent, tab: Scope, opts: { chosenSupplierId?: number } = {}): AssistantReply {
  const l = lang(intent.replyLanguage);
  const scope: Scope = { business: tab.business, role: effectiveRole(intent, tab) };
  const n = nounsFor(scope);
  const all = listOrders(scope);
  const open = all.filter((o) => o.status !== "dispatched");
  const today = todayISO();

  switch (intent.intent) {
    case "confirm":
      return { kind: "confirm" };
    case "cancel":
      return { kind: "cancel", say: T.cancel(l) };

    case "chase_orders": {
      let selected = open;
      if (intent.poNumbers.length) selected = selected.filter((o) => sameRef(intent.poNumbers, o.poNumber));
      const statuses = intent.statuses?.length ? intent.statuses : intent.poNumbers.length ? null : UNCONFIRMED;
      if (statuses) selected = selected.filter((o) => statuses.includes(o.status));
      const within = intent.dueWithinDays ?? (intent.poNumbers.length ? null : 7);
      if (within !== null) selected = selected.filter((o) => diffDays(o.dueDate, today) <= within);
      if (intent.supplierName || opts.chosenSupplierId) {
        const r = narrowToSupplier(selected, intent, opts.chosenSupplierId, all, n);
        if (!Array.isArray(r)) return r;
        selected = r;
      }
      const label = [
        within !== null ? `due within ${within} days` : null,
        statuses ? statuses.join(" / ") : null,
        intent.poNumbers.length ? intent.poNumbers.join(", ") : null,
      ].filter(Boolean).join(" · ");
      return makePlan(selected, intent, label || "selected", n);
    }

    case "recall_supplier": {
      if (!intent.supplierName && !opts.chosenSupplierId) return { kind: "not_understood", say: T.notUnderstood(l, n) };
      const r = narrowToSupplier(open, intent, opts.chosenSupplierId, all, n);
      if (!Array.isArray(r)) return r;
      return makePlan(r, intent, "call again", n);
    }

    case "send_whatsapp": {
      const statuses = intent.statuses?.length ? intent.statuses : (["delayed", "unclear", "no_answer"] as OrderStatus[]);
      const selected = open.filter((o) => statuses.includes(o.status));
      const count = new Set(selected.map((o) => o.supplierId)).size;
      return { kind: "answer", say: T.whatsappLater(l, n, count), orderIds: selected.map((o) => o.id) };
    }

    case "list_risky": {
      // Biggest impact first, and say what is at stake for the top ones.
      const risky = all.filter((o) => isAtRisk(o, today)).sort((a, b) => b.impact.atStake - a.impact.atStake);
      const items = risky.map((o, i) => (i < 2 && o.impact.atStake > 0 ? `${T.status(l, n, o)} (${o.impact.headline})` : T.status(l, n, o)));
      return { kind: "answer", say: T.risky(l, items), orderIds: risky.map((o) => o.id) };
    }

    case "order_status": {
      let found = intent.poNumbers.length ? all.filter((o) => sameRef(intent.poNumbers, o.poNumber)) : [];
      if (!found.length && (intent.supplierName || opts.chosenSupplierId)) {
        const r = narrowToSupplier(all, intent, opts.chosenSupplierId, all, n);
        if (!Array.isArray(r)) return r;
        found = r;
      }
      if (!found.length) return { kind: "answer", say: T.notFound(l, intent.poNumbers.join(", ") || intent.supplierName || "") };
      return { kind: "answer", say: found.map((o) => T.status(l, n, o)).join(l === "hi" ? "। " : ". "), orderIds: found.map((o) => o.id) };
    }

    case "summary": {
      const counts = { pending: 0, confirmed: 0, dispatched: 0, delayed: 0, unclear: 0, no_answer: 0 } as Record<OrderStatus, number>;
      for (const o of all) counts[o.status]++;
      const day = todayStats(scope.business);
      const today =
        day.calls === 0
          ? ""
          : l === "hi"
            ? ` आज ${day.calls} कॉल, लगभग ${formatDuration(day.minutesSaved, "hi")} बचे${day.delaysCaught ? `, ${day.delaysCaught} देरी पहले से पकड़ी` : ""}।`
            : ` Today: ${day.calls} call${day.calls === 1 ? "" : "s"}, about ${formatDuration(day.minutesSaved)} saved${day.delaysCaught ? `, ${day.delaysCaught} delay${day.delaysCaught === 1 ? "" : "s"} caught early` : ""}.`;
      return { kind: "answer", say: T.summary(l, n, counts) + today };
    }

    default:
      return { kind: "not_understood", say: T.notUnderstood(l, n) };
  }
}

/** Filter orders to one supplier, or ask which one if the name is ambiguous. */
function narrowToSupplier(
  orders: OrderWithSupplier[],
  intent: Intent,
  chosenSupplierId: number | undefined,
  all: OrderWithSupplier[],
  n: Nouns,
): OrderWithSupplier[] | AssistantReply {
  const l = lang(intent.replyLanguage);
  if (chosenSupplierId) return orders.filter((o) => o.supplierId === chosenSupplierId);
  const name = intent.supplierName ?? "";
  const matches = matchSuppliers(name, all);
  if (matches.length === 0) return { kind: "answer", say: T.noSupplier(l, n, name) };
  if (matches.length > 1) {
    return {
      kind: "choose",
      say: T.choose(l, n, name, matches.length),
      options: matches.map((s) => ({ supplierId: s.id, name: s.name, city: s.city })),
      intent,
    };
  }
  return orders.filter((o) => o.supplierId === matches[0].id);
}
