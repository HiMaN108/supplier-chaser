import { z } from "zod";
import { IntentSchema, parseIntent } from "@/lib/ai/intent";
import { respond } from "@/lib/assistant";

const Body = z.object({
  text: z.string().max(1000).default(""),
  awaitingConfirm: z.boolean().optional(),
  // Answer to a "which supplier?" question: re-run the earlier intent for this supplier.
  chosenSupplierId: z.number().int().optional(),
  intent: IntentSchema.optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { text, awaitingConfirm, chosenSupplierId, intent: priorIntent } = parsed.data;

  if (priorIntent && chosenSupplierId) {
    return Response.json({ reply: respond(priorIntent, { chosenSupplierId }), intent: priorIntent, source: "choice" });
  }
  if (!text.trim()) return Response.json({ error: "Empty command" }, { status: 400 });

  const { intent, source } = await parseIntent(text, { awaitingConfirm });
  return Response.json({ reply: respond(intent), intent, source });
}
