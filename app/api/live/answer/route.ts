import { z } from "zod";
import { answer } from "@/lib/calls/live";

const Body = z.object({ callId: z.number().int() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const r = answer(parsed.data.callId);
  if (!r) return Response.json({ error: "This call is no longer ringing" }, { status: 409 });
  return Response.json(r);
}
