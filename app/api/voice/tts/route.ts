import { z } from "zod";
import { LANGUAGES } from "@/lib/db/schema";
import { SarvamKeyMissingError, synthesize } from "@/lib/voice/sarvam";

const Body = z.object({ text: z.string().min(1).max(2500), language: z.enum(LANGUAGES), voice: z.enum(["agent", "supplier"]).optional() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  try {
    const audio = await synthesize(parsed.data.text, parsed.data.language, parsed.data.voice);
    return Response.json({ audio, mime: "audio/mpeg" });
  } catch (err) {
    if (err instanceof SarvamKeyMissingError) {
      return Response.json({ error: "key not set", provider: "sarvam" }, { status: 501 });
    }
    console.error("[tts]", err);
    return Response.json({ error: "Speech synthesis failed" }, { status: 502 });
  }
}
