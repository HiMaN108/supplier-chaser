import { z } from "zod";
import { supplierSaid } from "@/lib/calls/live";

const Body = z.object({ callId: z.number().int(), text: z.string().max(2000) });

// One supplier utterance in, the assistant's next line out.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const r = await supplierSaid(parsed.data.callId, parsed.data.text);
  if (!r) return Response.json({ error: "This call has ended" }, { status: 409 });
  return Response.json(r);
}
