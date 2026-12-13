import { z } from "zod";
import { IntentSchema, parseIntent } from "@/lib/ai/intent";
import { effectiveRole, respond } from "@/lib/assistant";
import { BUSINESS_IDS, CONTACT_ROLES, rolesOf } from "@/lib/business";

const Body = z.object({
  text: z.string().max(1000).default(""),
  awaitingConfirm: z.boolean().optional(),
  // Answer to a "which supplier?" question: re-run the earlier intent for this contact.
  chosenSupplierId: z.number().int().optional(),
  intent: IntentSchema.optional(),
  // The business and tab open on the dashboard.
  business: z.enum(BUSINESS_IDS).default("auto"),
  role: z.enum(CONTACT_ROLES).default("supplier"),
  // "AI off" switch on the dashboard: rules only, to show the fallback live.
  ai: z.boolean().default(true),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { text, awaitingConfirm, chosenSupplierId, intent: priorIntent, business } = parsed.data;
  const tab = { business, role: rolesOf(business).includes(parsed.data.role) ? parsed.data.role : "supplier" } as const;

  if (priorIntent && chosenSupplierId) {
    const role = effectiveRole(priorIntent, tab);
    return Response.json({ reply: respond(priorIntent, tab, { chosenSupplierId }), intent: priorIntent, source: "choice", role });
  }
  if (!text.trim()) return Response.json({ error: "Empty command" }, { status: 400 });

  const { intent, source } = await parseIntent(text, { awaitingConfirm, business, rulesOnly: !parsed.data.ai });
  const reply = respond(intent, tab);
  // `role` tells the dashboard to switch tabs when the command was about the other side.
  // A navigate reply carries its own business and tab.
  const role = reply.kind === "navigate" ? tab.role : reply.kind === "answer" && reply.role ? reply.role : effectiveRole(intent, tab);
  return Response.json({ reply, intent, source, role });
}
