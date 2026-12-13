import "server-only";
import { z } from "zod";
import type { CallExtraction, CallTurn, Order } from "../db/schema";
import { diffDays, resolveRelativeDate, todayISO } from "../dates";
import { activeProvider, LlmUnavailableError, structuredWith } from "./llm";

const ExtractionSchema = z.object({
  status: z.enum(["dispatched", "confirmed", "delayed", "unclear", "no_answer"]),
  promisedDate: z.string().nullable().describe("ISO yyyy-mm-dd: when the FULL order will be dispatched/delivered, or the confirmed / new date for a customer or patient; null if no clear date."),
  quantityReady: z.number().int().nullable().describe("Pieces/units that can go earlier as a partial shipment, if offered."),
  reason: z.string().nullable().describe("Short English reason for any delay or uncertainty, or a change a customer asked for, e.g. 'Raw material (steel) arrived late', 'Increase to 15 tiffins'."),
  confidence: z.number().describe("0-1. How clearly they committed. Vague answers ('dekhte hain', 'jaldi', 'ho jayega') are < 0.5."),
  quote: z.string().nullable().describe("Their key sentence, verbatim in the original language."),
  needsHuman: z.boolean().describe("True if they asked to talk to a person, refused to talk to the assistant, or (patients) mentioned a worrying symptom."),
});

const system = (contactNoun: string, guide: string) => `You read transcripts of short phone calls between a small Indian business's AI assistant and a ${contactNoun.toLowerCase()}.
The ${contactNoun.toLowerCase()}'s speech may be in Hindi, Tamil, Gujarati, Punjabi, Marathi, Bengali or English, often code-mixed, and may contain speech-to-text errors.
In the transcript the other person is labelled "Contact".

Decide the outcome for the item(s) discussed:
${guide}

Rules:
- A wrong "confirmed" is worse than "unclear": the business stops following up. When in doubt, choose unclear with low confidence.
- Resolve relative dates ("kal", "parson", "Thursday", "4 din mein", "நேற்று") against today's date.`;

export type ExtractContext = {
  orders: Pick<Order, "poNumber" | "item" | "quantity" | "unit" | "dueDate">[];
  transcript: CallTurn[];
  /** Outcome rules for this kind of call (from lib/business.ts). */
  guide: string;
  contactNoun: string;
};

export async function extractOutcome(ctx: ExtractContext, fallback: () => CallExtraction): Promise<{ result: CallExtraction; source: string }> {
  const supplierSpoke = ctx.transcript.some((t) => t.speaker === "supplier");
  if (!supplierSpoke) {
    return { result: { status: "no_answer", promisedDate: null, quantityReady: null, reason: null, confidence: 1, quote: null, needsHuman: false }, source: "rules" };
  }

  if (activeProvider()) {
    try {
      const today = todayISO();
      // Nobody is waiting on this: keep the free backup quota for live calls and commands.
      const { data: raw, provider } = await structuredWith({
        background: true,
        timeoutMs: 60_000,
        schema: ExtractionSchema,
        system: system(ctx.contactNoun, ctx.guide),
        user: [
          `Today is ${today}.`,
          `Items on this call:`,
          ...ctx.orders.map((o) => `- ${o.poNumber}: ${o.quantity} ${o.unit} ${o.item}, due ${o.dueDate}`),
          ``,
          `Transcript:`,
          ...ctx.transcript.map((t) => `${t.speaker === "agent" ? "Assistant" : "Contact"}: ${t.text}`),
        ].join("\n"),
      });
      return { result: applySafetyRules(raw, ctx), source: provider };
    } catch (err) {
      if (err instanceof LlmUnavailableError) console.warn(`[extract] ${err.message}; using fallback`);
      else console.error("[extract] LLM failed, using fallback:", err);
    }
  }
  // Keys set but every model failed (after retries): don't guess from keywords.
  // Mark it unclear so a person reads the transcript; the order is followed up.
  if (activeProvider()) {
    return { result: { status: "unclear", promisedDate: null, quantityReady: null, reason: "AI was busy and couldn't read this call; check the transcript", confidence: 0, quote: null, needsHuman: false }, source: "busy" };
  }
  // No AI key at all (the offline demo): the rules read the call.
  return { result: applySafetyRules(fallback(), ctx), source: "rules" };
}

/** Guard-rails applied to every extraction, whatever produced it. */
export function applySafetyRules(e: CallExtraction, ctx: ExtractContext): CallExtraction {
  const out = { ...e };
  // Validate the date; try the deterministic parser on the supplier's words if missing.
  if (out.promisedDate && !/^\d{4}-\d{2}-\d{2}$/.test(out.promisedDate)) out.promisedDate = null;
  if (!out.promisedDate && out.status !== "unclear" && out.status !== "no_answer") {
    const said = ctx.transcript.filter((t) => t.speaker === "supplier").map((t) => t.textEn ?? t.text).join(" ");
    out.promisedDate = resolveRelativeDate(said);
  }
  if (out.needsHuman) out.status = "unclear";
  // "Ready early" only makes sense for a partial shipment.
  const smallest = Math.min(...ctx.orders.map((o) => o.quantity));
  if (out.quantityReady !== null && (out.quantityReady <= 0 || out.quantityReady >= smallest || out.status === "dispatched")) out.quantityReady = null;
  // Low confidence is never a confirmation.
  if (out.confidence < 0.7 && (out.status === "confirmed" || out.status === "dispatched")) out.status = "unclear";
  return out;
}

/** Per-order status: a promised date after that order's due date is a delay. */
export function statusForOrder(e: CallExtraction, dueDate: string): CallExtraction["status"] {
  if ((e.status === "confirmed" || e.status === "delayed") && e.promisedDate) {
    return diffDays(e.promisedDate, dueDate) > 0 ? "delayed" : "confirmed";
  }
  return e.status;
}
