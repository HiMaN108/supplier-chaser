import { z } from "zod";
import { decline } from "@/lib/calls/live";

const Body = z.object({ callId: z.number().int() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  decline(parsed.data.callId);
  return Response.json({ ok: true });
}
