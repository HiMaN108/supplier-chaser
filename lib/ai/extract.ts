import "server-only";
import { z } from "zod";
import type { CallExtraction, CallTurn, Order } from "../db/schema";
import { diffDays, resolveRelativeDate, todayISO } from "../dates";
import { activeProvider, LlmUnavailableError, structured } from "./llm";

const ExtractionSchema = z.object({
  status: z.enum(["dispatched", "confirmed", "delayed", "unclear", "no_answer"]),
  promisedDate: z.string().nullable().describe("ISO yyyy-mm-dd when the FULL order will be dispatched/delivered; null if no clear date."),
  quantityReady: z.number().int().nullable().describe("Pieces/units that can go earlier as a partial shipment, if offered."),
  reason: z.string().nullable().describe("Short English reason for any delay or uncertainty, e.g. 'Raw material (steel) arrived late'."),
  confidence: z.number().describe("0-1. How clearly the supplier committed. Vague answers ('dekhte hain', 'jaldi', 'ho jayega') are < 0.5."),
  quote: z.string().nullable().describe("The supplier's key sentence, verbatim in the original language."),
  needsHuman: z.boolean().describe("True if the supplier asked to talk to a person or refused to talk to the assistant."),
});

const SYSTEM = `You read transcripts of short phone calls between a buyer's AI assistant and an Indian supplier about purchase orders.
Supplier speech may be in Hindi, Tamil, Gujarati, Punjabi, Marathi, Bengali or English, often code-mixed, and may contain speech-to-text errors.

Decide the outcome for the order(s) discussed:
- dispatched: the goods have already left.
- confirmed: the supplier committed to a specific date that is on or before the due date.
- delayed: the committed date is after the due date, or the supplier said it is late.
- unclear: no firm date, vague promises ("dekhte hain", "jaldi", "ho jayega", "பார்க்கலாம்"), or the supplier asked for a human.
- no_answer: the supplier never spoke.

Rules:
- A wrong "confirmed" is worse than "unclear": the buyer stops chasing. When in doubt, choose unclear with low confidence.
- Resolve relative dates ("kal", "parson", "Thursday", "4 din mein", "நேற்று") against today's date.
- If a partial shipment is offered, put the partial quantity in quantityReady and the date for the FULL order in promisedDate.`;

export type ExtractContext = {
  orders: Pick<Order, "poNumber" | "item" | "quantity" | "unit" | "dueDate">[];
  transcript: CallTurn[];
};

export async function extractOutcome(ctx: ExtractContext, fallback: () => CallExtraction): Promise<{ result: CallExtraction; source: string }> {
  const supplierSpoke = ctx.transcript.some((t) => t.speaker === "supplier");
  if (!supplierSpoke) {
    return { result: { status: "no_answer", promisedDate: null, quantityReady: null, reason: null, confidence: 1, quote: null, needsHuman: false }, source: "rules" };
  }

  const provider = activeProvider();
  if (provider) {
    try {
      const today = todayISO();
      const raw = await structured({
        schema: ExtractionSchema,
        system: SYSTEM,
        user: [
          `Today is ${today}.`,
          `Orders on this call:`,
          ...ctx.orders.map((o) => `- ${o.poNumber}: ${o.quantity} ${o.unit} ${o.item}, due ${o.dueDate}`),
          ``,
          `Transcript:`,
          ...ctx.transcript.map((t) => `${t.speaker === "agent" ? "Assistant" : "Supplier"}: ${t.text}`),
        ].join("\n"),
      });
      return { result: applySafetyRules(raw, ctx), source: provider };
    } catch (err) {
      if (err instanceof LlmUnavailableError) console.warn(`[extract] ${err.message}; using fallback`);
      else console.error("[extract] LLM failed, using fallback:", err);
    }
  }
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
