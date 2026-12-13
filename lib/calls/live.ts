import "server-only";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client";
import { calls, orders, suppliers, type CallTurn, type Language, type Order, type Supplier } from "../db/schema";
import { formatDate, todayISO } from "../dates";
import { activeProvider, structuredWith } from "../ai/llm";
import { LANGUAGE_NAMES } from "../voice/languages";
import { agentLines, callCtx, greetArgs, greetingWithMemory, type Line } from "./scripts";
import { lastBrokenPromise, promiseContext } from "../promises";
import { trustFor } from "../trust";
import { computeImpact } from "../impact";
import { BUSINESSES, roleConfig } from "../business";

// A live call: the supplier talks to the assistant from the /supplier page on
// their phone (browser mic + speaker). The same turn logic would drive a
// telephony line (Twilio/Exotel) in production; only the transport differs.

const MAX_AGENT_TURNS = 7;
export const RING_TIMEOUT_MS = 35_000;
export const MAX_CALL_MS = 5 * 60_000;

// ---------- Which supplier phones are online ----------

const g = globalThis as unknown as { __livePhones?: Map<number, number> };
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

function greeting(contact: Supplier, callOrders: Order[]): Line {
  const broken = contact.role === "supplier" ? lastBrokenPromise(callOrders.map((o) => o.id)) : null;
  return greetingWithMemory(agentLines(contact.language, callCtx(contact)), greetArgs(callOrders), broken?.promisedDate ?? null);
}

// ---------- Public actions (used by the /api/live routes) ----------

export function answer(callId: number): { say: string; language: Language } | null {
  const live = loadLiveCall(callId);
  if (!live || live.call.state !== "dialling") return null;
  const line = greeting(live.supplier, live.callOrders);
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

  const { line, end, source } = await nextTurn(live.supplier, live.callOrders, transcript, callId);
  appendTurn(callId, "agent", line);
  console.log(`[live] call ${callId} turn → ${source}${heard ? "" : " (heard nothing)"}`);
  if (end) getDb().update(calls).set({ state: "done", endedAt: now() }).where(eq(calls.id, callId)).run();
  return { say: line.text, end, source };
}

// ---------- Deciding the next line ----------

const NextTurnSchema = z.object({
  say: z.string().describe("What the assistant says next, in the contact's language. One or two short spoken sentences."),
  sayEn: z.string().describe("English translation of `say`."),
  end: z.boolean().describe("True if this line closes the call (thank-you / goodbye)."),
});

function systemPrompt(contact: Supplier) {
  const biz = BUSINESSES[contact.business];
  const role = roleConfig(contact.business, contact.role);
  const who = role.contact.en.toLowerCase();
  return `You are the phone assistant of ${biz.name}, ${biz.about}
You are on a live voice call with a ${who} (${contact.name}).
Speak ${LANGUAGE_NAMES[contact.language]} the way people in India speak on the phone: short, polite, natural, code-mixed with common English words (order, dispatch, date, tiffin, appointment) is fine. Use a female first person in Hindi ("bol rahi hoon").

${role.callGoal}

Rules:
- One question per turn. Never more than two short sentences. This is speech, not text: no lists, no symbols.
- Vague answers ("dekhte hain", "jaldi", "ho jayega") are not dates: politely ask for a specific day, at most twice, then close saying you'll follow up.
- If they ask for a person/manager or refuse to talk, say the ${biz.manager} will call back, and end.
- If their words look garbled (speech-to-text errors), ask them to repeat.
- Never invent facts. Never agree to change prices or quantities.
- Dates: say them like "2 December" or "Thursday, 4 December", not ISO.
- Memory: you may be given what they promised on earlier calls. If an earlier promise was broken, the greeting already mentioned it; do not repeat it, but if they now give a new date, ask once, politely, what will be different this time, and ask them to commit firmly. Never blame or threaten.
- If they now give the same date they promised before, treat it as a re-confirmation.
- Impact: you may be told what a delay costs us (a production line stopping, meals or patients affected). If it is serious, mention it once, briefly, to explain why the date matters ("hamari Line 2 ruk jayegi"). Never threaten, never mention money.
- Trust: you may be told the supplier's trust score. With a "risky" supplier, be politely firmer: get an exact day, ask once what could stop it, and ask whether part of the quantity can go first. With a "reliable" one, keep it short.`;
}

async function nextTurn(contact: Supplier, callOrders: Order[], transcript: CallTurn[], callId: number): Promise<{ line: Line; end: boolean; source: string }> {
  const ctx = callCtx(contact);
  const agentTurns = transcript.filter((t) => t.speaker === "agent").length;
  if (agentTurns >= MAX_AGENT_TURNS) return { line: agentLines(contact.language, ctx).noted, end: true, source: "limit" };

  if (activeProvider()) {
    try {
      const today = todayISO();
      // A live caller is waiting: Gemini, then Kimi, then the scripted rules.
      const { data: r, provider } = await structuredWith({
        timeoutMs: 9_000,
        schema: NextTurnSchema,
        system: systemPrompt(contact),
        user: [
          `Today is ${today} (${new Date(`${today}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })}).`,
          `${roleConfig(contact.business, contact.role).itemColumn} on this call:`,
          ...callOrders.map((o) => `- ${o.poNumber}: ${o.quantity} ${o.unit} ${o.item}, due ${o.dueDate} (${formatDate(o.dueDate)})`),
          ...(() => {
            const cfg = roleConfig(contact.business, contact.role).impact;
            const t0 = contact.role === "supplier" ? trustFor(contact.id) : null;
            const lines = callOrders
              .map((o) => ({ o, i: computeImpact(o, cfg, t0) }))
              .filter(({ i }) => i.level === "stops" || i.level === "stopped" || i.level === "tight")
              .map(({ o, i }) => `- ${o.poNumber}: ${i.headline}. ${i.why ?? ""}`);
            return lines.length ? [``, `What a delay costs us:`, ...lines] : [];
          })(),
          ...(() => {
            const t = contact.role === "supplier" ? trustFor(contact.id) : null;
            return t ? [``, `Trust: ${t.score}/100 (${t.tier}): ${t.label}; kept ${t.kept}, broke ${t.broken} promises.`] : [];
          })(),
          ...(() => {
            const memory = promiseContext(callOrders);
            return memory.length ? [``, `Earlier promises (from past calls):`, ...memory] : [];
          })(),
          ``,
          `Call so far:`,
          ...transcript.map((t) => `${t.speaker === "agent" ? "Assistant" : contact.name}: ${t.text}`),
          ``,
          `What does the assistant say next?`,
        ].join("\n"),
        maxTokens: 400,
      });
      busyTurns.delete(callId);
      return { line: { text: r.say, en: r.sayEn }, end: r.end, source: provider };
    } catch (err) {
      console.warn("[live] every AI model failed this turn:", err instanceof Error ? err.message : err);
    }
    // Only the AI talks: a script can't follow a real conversation. If no model
    // answered, ask them to repeat once; if it is still down, promise a call back.
    const misses = (busyTurns.get(callId) ?? 0) + 1;
    busyTurns.set(callId, misses);
    return misses < 2 ? { line: BUSY_REPEAT[contact.language], end: false, source: "busy" } : { line: BUSY_CALLBACK[contact.language], end: true, source: "busy" };
  }
  // No AI key at all: nothing can hold a conversation, so end politely.
  return { line: BUSY_CALLBACK[contact.language], end: true, source: "no-key" };
}

// Turns in a row where no AI model answered, per call.
const busyTurns = new Map<number, number>();

const BUSY_REPEAT: Record<Language, Line> = {
  hi: { text: "माफ़ कीजिए, आवाज़ ठीक से नहीं आई। क्या आप फिर से बोल सकते हैं?", en: "Sorry, I didn't catch that. Could you say it again?" },
  ta: { text: "மன்னிக்கவும், சரியாகக் கேட்கவில்லை. மீண்டும் சொல்ல முடியுமா?", en: "Sorry, I didn't catch that. Could you say it again?" },
  gu: { text: "માફ કરશો, બરાબર સંભળાયું નહીં. ફરીથી કહી શકો?", en: "Sorry, I didn't catch that. Could you say it again?" },
  pa: { text: "ਮਾਫ਼ ਕਰਨਾ, ਠੀਕ ਤਰ੍ਹਾਂ ਸੁਣਿਆ ਨਹੀਂ। ਕੀ ਤੁਸੀਂ ਦੁਬਾਰਾ ਦੱਸ ਸਕਦੇ ਹੋ?", en: "Sorry, I didn't catch that. Could you say it again?" },
  mr: { text: "माफ करा, नीट ऐकू आलं नाही. पुन्हा सांगाल का?", en: "Sorry, I didn't catch that. Could you say it again?" },
  bn: { text: "দুঃখিত, ঠিক শুনতে পাইনি। আবার বলবেন?", en: "Sorry, I didn't catch that. Could you say it again?" },
  en: { text: "Sorry, I didn't catch that. Could you say it again?", en: "Sorry, I didn't catch that. Could you say it again?" },
};

const BUSY_CALLBACK: Record<Language, Line> = {
  hi: { text: "माफ़ कीजिए, लाइन में दिक्कत है। हम थोड़ी देर में आपको फिर कॉल करेंगे। धन्यवाद।", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  ta: { text: "மன்னிக்கவும், இணைப்பில் சிக்கல். சிறிது நேரத்தில் மீண்டும் அழைக்கிறோம். நன்றி.", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  gu: { text: "માફ કરશો, લાઇનમાં તકલીફ છે. થોડી વારમાં ફરી કૉલ કરીશું. આભાર.", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  pa: { text: "ਮਾਫ਼ ਕਰਨਾ, ਲਾਈਨ ਵਿੱਚ ਦਿੱਕਤ ਹੈ। ਥੋੜ੍ਹੀ ਦੇਰ ਵਿੱਚ ਦੁਬਾਰਾ ਕਾਲ ਕਰਾਂਗੇ। ਧੰਨਵਾਦ।", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  mr: { text: "माफ करा, लाईनमध्ये अडचण आहे. थोड्या वेळाने पुन्हा कॉल करू. धन्यवाद.", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  bn: { text: "দুঃখিত, লাইনে সমস্যা হচ্ছে। একটু পরে আবার ফোন করব। ধন্যবাদ।", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
  en: { text: "Sorry, the line isn't clear. We'll call you back shortly. Thank you.", en: "Sorry, the line isn't clear. We'll call you back shortly. Thank you." },
};

