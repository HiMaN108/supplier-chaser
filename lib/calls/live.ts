import "server-only";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client";
import { calls, orders, suppliers, type CallExtraction, type CallTurn, type Language, type Order } from "../db/schema";
import { formatDate, resolveRelativeDate, todayISO } from "../dates";
import { activeProvider, structured } from "../ai/llm";
import { LANGUAGE_NAMES } from "../voice/languages";
import { AGENT, BUYER_COMPANY, type Line } from "./scripts";

// A live call: the supplier talks to the assistant from the /supplier page on
// their phone (browser mic + speaker). The same turn logic would drive a
// telephony line (Twilio/Exotel) in production; only the transport differs.

const MAX_AGENT_TURNS = 7;
export const RING_TIMEOUT_MS = 35_000;
export const MAX_CALL_MS = 5 * 60_000;

// ---------- Which supplier phones are online ----------

const g = globalThis as unknown as { __livePhones?: Map<number, number>; __liveState?: Map<number, RuleState> };
const phones = (g.__livePhones ??= new Map());

/** Called by the /supplier page every second while it is open. */
export function heartbeat(supplierId: number) {
  phones.set(supplierId, Date.now());
}

export function isPhoneOnline(supplierId: number): boolean {
  return Date.now() - (phones.get(supplierId) ?? 0) < 5_000;
}

export function onlinePhones(): number[] {
  return [...phones.keys()].filter(isPhoneOnline);
}

// ---------- Call data helpers ----------

const now = () => new Date().toISOString();

export function loadLiveCall(callId: number) {
  const db = getDb();
  const call = db.select().from(calls).where(eq(calls.id, callId)).get();
  if (!call || call.mode !== "real") return null;
  const supplier = db.select().from(suppliers).where(eq(suppliers.id, call.supplierId)).get()!;
  const callOrders = db.select().from(orders).where(inArray(orders.id, call.orderIds)).all();
  return { call, supplier, callOrders };
}

function appendTurn(callId: number, speaker: CallTurn["speaker"], line: Line) {
  const db = getDb();
  const c = db.select({ transcript: calls.transcript }).from(calls).where(eq(calls.id, callId)).get();
  const transcript = [...(c?.transcript ?? []), { speaker, text: line.text, textEn: line.en, at: now() }];
  db.update(calls).set({ transcript }).where(eq(calls.id, callId)).run();
  return transcript;
}

function greeting(language: Language, callOrders: Order[]): Line {
  const first = callOrders[0];
  const pos = callOrders.map((o) => o.poNumber.replace("PO-", "")).join(", ");
  return AGENT[language].greet(pos, first.quantity.toLocaleString("en-IN"), first.item);
}

// ---------- Public actions (used by the /api/live routes) ----------

export function answer(callId: number): { say: string; language: Language } | null {
  const live = loadLiveCall(callId);
  if (!live || live.call.state !== "dialling") return null;
  const line = greeting(live.supplier.language, live.callOrders);
  getDb().update(calls).set({ state: "talking" }).where(eq(calls.id, callId)).run();
  appendTurn(callId, "agent", line);
  return { say: line.text, language: live.supplier.language };
}

export function decline(callId: number) {
  const live = loadLiveCall(callId);
  if (!live || live.call.state !== "dialling") return;
  getDb().update(calls).set({ state: "no_answer", endedAt: now() }).where(eq(calls.id, callId)).run();
}

export function hangUp(callId: number) {
  const live = loadLiveCall(callId);
  if (!live || live.call.state !== "talking") return;
  getDb().update(calls).set({ state: "done", endedAt: now() }).where(eq(calls.id, callId)).run();
}

/** The supplier said something: record it and decide what the assistant says next. */
export async function supplierSaid(callId: number, text: string): Promise<{ say: string; end: boolean; source: string } | null> {
  const live = loadLiveCall(callId);
  if (!live || live.call.state !== "talking") return null;
  const heard = text.trim();
  const transcript = appendTurn(callId, "supplier", { text: heard || "…", en: heard ? "" : "(silence)" });

  const { line, end, source } = await nextTurn(live.supplier.language, live.callOrders, transcript, callId);
  appendTurn(callId, "agent", line);
  if (end) getDb().update(calls).set({ state: "done", endedAt: now() }).where(eq(calls.id, callId)).run();
  return { say: line.text, end, source };
}

// ---------- Deciding the next line ----------

const NextTurnSchema = z.object({
  say: z.string().describe("What the assistant says next, in the supplier's language. One or two short spoken sentences."),
  sayEn: z.string().describe("English translation of `say`."),
  end: z.boolean().describe("True if this line closes the call (thank-you / goodbye)."),
});

function systemPrompt(language: Language) {
  return `You are the phone assistant of ${BUYER_COMPANY}, an Indian auto-parts manufacturer. You are on a live voice call with a supplier about purchase orders.
Speak ${LANGUAGE_NAMES[language]} the way people in Indian factories speak on the phone: short, polite, natural, code-mixed with common English words (PO, dispatch, date, quantity) is fine. Use a female first person in Hindi ("bol rahi hoon").

Goal, in order:
1. Find out whether the goods are dispatched. If not, get a firm date.
2. If the date is late or vague, ask once whether part of the quantity can go earlier, and briefly why it is late.
3. Read the date (and any partial quantity) back and get a "yes" before closing.
4. Close: thank them and say a WhatsApp confirmation is coming. Set end=true.

Rules:
- One question per turn. Never more than two short sentences. This is speech, not text: no lists, no symbols.
- Vague answers ("dekhte hain", "jaldi", "ho jayega") are not dates: politely ask for a specific day, at most twice, then close saying you'll follow up.
- If the supplier asks for a person/manager or refuses to talk, say the purchase manager will call back, and end.
- If the supplier's words look garbled (speech-to-text errors), ask them to repeat.
- Never invent facts. Never agree to change prices or quantities.
- Dates: say them like "2 December" or "Thursday, 4 December", not ISO.`;
}

async function nextTurn(language: Language, callOrders: Order[], transcript: CallTurn[], callId: number): Promise<{ line: Line; end: boolean; source: string }> {
  const agentTurns = transcript.filter((t) => t.speaker === "agent").length;
  if (agentTurns >= MAX_AGENT_TURNS) return { line: AGENT[language].noted, end: true, source: "limit" };

  const provider = activeProvider();
  if (provider) {
    try {
      const today = todayISO();
      const r = await structured({
        schema: NextTurnSchema,
        system: systemPrompt(language),
        user: [
          `Today is ${today} (${new Date(`${today}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })}).`,
          `Orders on this call:`,
          ...callOrders.map((o) => `- ${o.poNumber}: ${o.quantity} ${o.unit} ${o.item}, due ${o.dueDate} (${formatDate(o.dueDate)})`),
          ``,
          `Call so far:`,
          ...transcript.map((t) => `${t.speaker === "agent" ? "Assistant" : "Supplier"}: ${t.text}`),
          ``,
          `What does the assistant say next?`,
        ].join("\n"),
        maxTokens: 400,
      });
      return { line: { text: r.say, en: r.sayEn }, end: r.end, source: provider };
    } catch (err) {
      console.warn("[live] LLM turn failed, using rules:", err instanceof Error ? err.message : err);
    }
  }
  return { ...ruleTurn(language, transcript, callId), source: "rules" };
}

// Deterministic fallback so a live call still works with no LLM key.
type RuleState = { clarifies: number; readBackDate: string | null; askedPartial: boolean };
const ruleStates = (g.__liveState ??= new Map());

const WANTS_HUMAN = /manager|insaan|aadmi|person|human|sahab se|seth|मैनेजर|इंसान|आदमी|किसी से बात|मालिक/i;
const DISPATCHED = /bhej diya|bhej di|dispatch (ho )?gaya|nikal gaya|nikal chuka|already sent|dispatched|भेज दिया|भेज दी|निकल गया|निकल चुका|डिस्पैच हो गया|dispatch हो गया/i;
const YES = /^(haan|ha|haa|ji|yes|sahi|theek|thik|ok|okay|bilkul|हाँ|हां|जी|सही|ठीक|बिल्कुल)/i;
const NO = /^(nahi|nahin|no|galat|नहीं|ना|गलत)/i;

function ruleTurn(language: Language, transcript: CallTurn[], callId: number): { line: Line; end: boolean } {
  const agent = AGENT[language];
  const st: RuleState = ruleStates.get(callId) ?? { clarifies: 0, readBackDate: null, askedPartial: false };
  ruleStates.set(callId, st);
  const said = transcript.at(-1)?.text.trim() ?? "";

  if (WANTS_HUMAN.test(said)) return { line: agent.human, end: true };

  if (st.readBackDate) {
    if (YES.test(said)) return { line: agent.close, end: true };
    st.readBackDate = null;
    if (NO.test(said) && !resolveRelativeDate(said)) return { line: agent.clarify, end: false };
  }

  if (DISPATCHED.test(said)) return { line: agent.close, end: true };

  const date = resolveRelativeDate(said);
  if (date) {
    st.readBackDate = date;
    return { line: agent.readBack(formatDate(date)), end: false };
  }

  if (st.clarifies < 2) {
    st.clarifies++;
    return { line: st.clarifies === 2 && !st.askedPartial ? ((st.askedPartial = true), agent.partial) : agent.clarify, end: false };
  }
  return { line: agent.noted, end: true };
}

/** Outcome used when the LLM can't read the transcript (no key / outage). */
export function ruleOutcome(transcript: CallTurn[]): CallExtraction {
  const supplierLines = transcript.filter((t) => t.speaker === "supplier").map((t) => t.text);
  const all = supplierLines.join(" ");
  const base = { quantityReady: null, reason: null, quote: supplierLines[0] ?? null };
  if (!supplierLines.length) return { ...base, status: "no_answer", promisedDate: null, reason: "Supplier did not answer", confidence: 1, needsHuman: false };
  if (WANTS_HUMAN.test(all)) return { ...base, status: "unclear", promisedDate: null, confidence: 0.9, needsHuman: true };
  if (DISPATCHED.test(all)) return { ...base, status: "dispatched", promisedDate: todayISO(), confidence: 0.8, needsHuman: false };
  // The last date mentioned wins (the supplier may correct themselves).
  const date = supplierLines.map((l) => resolveRelativeDate(l)).filter(Boolean).at(-1) ?? null;
  if (date) return { ...base, status: "confirmed", promisedDate: date, confidence: 0.75, needsHuman: false };
  return { ...base, status: "unclear", promisedDate: null, confidence: 0.4, needsHuman: false };
}

export function forgetRuleState(callId: number) {
  ruleStates.delete(callId);
}
