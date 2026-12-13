import "server-only";
import { z } from "zod";
import { LANGUAGES, ORDER_STATUSES } from "../db/schema";
import { BUSINESS_IDS, BUSINESSES, CONTACT_ROLES, rolesOf, type BusinessId } from "../business";
import { todayISO } from "../dates";
import { activeProvider, LlmUnavailableError, structuredWith, type LlmProvider } from "./llm";

export const INTENTS = [
  "chase_orders", // call suppliers for a set of orders
  "recall_supplier", // call one named supplier again
  "list_risky", // which orders are at risk / late
  "order_status", // status of one PO or supplier
  "send_whatsapp", // send WhatsApp to suppliers of matching orders
  "summary", // overall summary
  "confirm", // yes / start
  "cancel", // no / stop: only the assistant's own proposed plan
  "help", // what can you do / hello
  "navigate", // switch business or tab, open an order
  "trust", // which suppliers are (un)reliable
  "unsupported", // a real request we can't do yet (prices, payments, cancelling a booking)
  "unknown",
] as const;

export const IntentSchema = z.object({
  intent: z.enum(INTENTS),
  dueWithinDays: z
    .number()
    .int()
    .nullable()
    .describe("Only orders due within this many days from today. 7 for 'this week'. null if not mentioned."),
  statuses: z
    .array(z.enum(ORDER_STATUSES))
    .nullable()
    .describe("Order statuses to include. 'not confirmed' = pending, unclear, no_answer. null if not mentioned."),
  supplierName: z.string().nullable().describe("Supplier, customer or patient name as spoken, e.g. 'Sharma'. null if none."),
  audience: z
    .enum(CONTACT_ROLES)
    .nullable()
    .describe("Who to deal with: 'supplier' (suppliers, vendors, distributors, stock) or 'customer' (customers, tiffin subscribers, patients, appointments). null if not said."),
  poNumbers: z.array(z.string()).describe("PO numbers mentioned, normalised like 'PO-4521'. Empty if none."),
  reportBy: z.string().nullable().describe("When the buyer wants the summary, as HH:MM 24h, e.g. '12:00' for 'dopahar tak'. null if not said."),
  lateThresholdDays: z.number().int().nullable().describe("Flag orders late by more than N days, if mentioned."),
  replyLanguage: z.enum(LANGUAGES).describe("Language the buyer mainly spoke. Hinglish counts as 'hi'."),
  confidence: z.number().describe("0-1: how sure you are about the intent and its fields."),
  targetBusiness: z
    .enum(BUSINESS_IDS)
    .nullable()
    .describe("navigate only: the business to open. 'auto' = auto parts / factory, 'tiffin' = tiffin / kitchen, 'clinic' = clinic / pharmacy / hospital. null otherwise."),
  trustRank: z.enum(["worst", "best"]).nullable().describe("trust only: 'worst' for unreliable / risky / drop, 'best' for most reliable. null otherwise."),
  unsupportedWhat: z.string().nullable().describe("unsupported only: what they asked for, in 3-6 English words, e.g. 'compare supplier prices'. null otherwise."),
});

export type Intent = z.infer<typeof IntentSchema>;

const SYSTEM = `You understand short spoken commands from staff at small Indian businesses (a factory purchase desk, a tiffin service, a clinic with a pharmacy).
They talk to "Supplier Chaser", an assistant that phones their suppliers about orders, and their customers or patients about bookings and appointments.
Speech is often code-mixed (Hinglish, Tanglish), transcribed by speech-to-text, and may contain errors.

Map the command to one intent:
- chase_orders: call contacts about orders or bookings ("is hafte due orders ke suppliers ko call karo", "kal ke tiffin customers ko confirm karo", "patients ko appointment ke liye call karo").
- recall_supplier: call one named supplier again ("Sharma ko dobara call karo").
- list_risky: which orders are late or at risk ("kaunse orders risk mein hain?").
- order_status: status of a specific PO or supplier ("PO 4521 ka status?").
- send_whatsapp: message suppliers on WhatsApp ("delay wale orders WhatsApp pe bhej do").
- summary: overall picture, including how much time was saved today ("aaj ka summary batao", "aaj kitna time bacha?").
- confirm: agreeing to a proposed plan ("haan", "shuru karo", "ok go ahead", "chalo").
- cancel: stopping ("ruko", "nahi", "cancel", "band karo").
- help: greetings or asking what the assistant can do ("hello", "kya kar sakti ho?", "help").
- navigate: open a business, a tab or an order ("clinic kholo", "switch to tiffin", "PO 4521 kholo", "patients dikhao").
- trust: which suppliers are reliable or not ("sabse unreliable supplier kaun hai?", "which supplier should I stop working with?").
- unsupported: a real request the assistant cannot do. It has NO price, rate, payment, quality or invoice data, and it cannot cancel, reschedule or create orders, bookings or appointments. ("call the cheapest supplier", "Rina ka appointment cancel karo", "payment bhejo").
- unknown: anything else.

Rules:
- "not confirmed" / "confirm nahi hue" means statuses pending, unclear and no_answer.
- "this week" / "is hafte" means dueWithinDays 7; "aaj" 0; "kal tak" 1.
- Normalise PO numbers to "PO-<digits>". Spoken digits like "char paanch do ek" mean 4521.
- If a field is not mentioned, use null (or [] for poNumbers). Never invent supplier names.
- "cancel" ONLY means stopping the assistant's own proposed plan or calls. Cancelling or rescheduling an order, booking or appointment is "unsupported".
- Never use chase_orders for a request that depends on something the assistant can't know (price, quality, distance): that is "unsupported".
- audience "customer" only when customers, subscribers, patients, bookings or appointments are said. Meals, patients or rupees *at stake* from late supplies are the supplier side.
- Lower confidence when the transcript looks garbled.`;

/** An empty "didn't understand" intent, used when no model answered. */
function nothing(): Intent {
  return {
    intent: "unknown",
    dueWithinDays: null,
    statuses: null,
    supplierName: null,
    audience: null,
    poNumbers: [],
    reportBy: null,
    lateThresholdDays: null,
    replyLanguage: "hi",
    confidence: 0,
    targetBusiness: null,
    trustRank: null,
    unsupportedWhat: null,
  };
}

/**
 * Understands a spoken command with the AI only: Gemini, then the backups.
 * Nothing is guessed from keywords. If no model answers, or no key is set,
 * the caller says so and asks again.
 */
export async function parseIntent(text: string, opts: { awaitingConfirm?: boolean; business?: BusinessId } = {}): Promise<{
  intent: Intent;
  /** "busy": keys are set but no model answered. "no-key": no AI key at all. */
  source: LlmProvider | "busy" | "no-key";
}> {
  if (!activeProvider()) return { intent: nothing(), source: "no-key" };

  try {
    const { data: intent, provider } = await structuredWith({
      schema: IntentSchema,
      system: SYSTEM,
      timeoutMs: 8_000, // someone is waiting on the reply
      user: [
        `Today is ${todayISO()}.${opts.awaitingConfirm ? " The assistant just proposed a plan and asked 'Shall I start?' — a yes is confirm, a no or stop is cancel." : ""}`,
        opts.business ? businessLine(opts.business) : "",
        `Command: "${text}"`,
      ].filter(Boolean).join("\n"),
    });
    return { intent, source: provider };
  } catch (err) {
    if (err instanceof LlmUnavailableError) console.warn(`[intent] ${err.message}; asking to repeat`);
    else console.error(`[intent] AI failed, asking to repeat:`, err);
    return { intent: nothing(), source: "busy" };
  }
}

function businessLine(id: BusinessId): string {
  const b = BUSINESSES[id];
  const sides = rolesOf(id).map((r) => `${r}: "${b.roles[r]!.contacts.en}"`).join(", ");
  return `Business: ${b.name} (${b.kind}). Contact groups: ${sides}.`;
}
