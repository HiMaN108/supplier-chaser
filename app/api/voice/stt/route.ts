import { SarvamKeyMissingError, transcribe } from "@/lib/voice/sarvam";
import { LANGUAGES, type Language } from "@/lib/db/schema";

const MAX_BYTES = 4 * 1024 * 1024;

// Multipart: audio (Blob), language ("auto" | "hi" | "ta" ...)
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) {
    return Response.json({ error: "No audio received" }, { status: 400 });
  }
  if (audio.size > MAX_BYTES) return Response.json({ error: "Recording too long" }, { status: 413 });

  const raw = String(form?.get("language") ?? "auto");
  const language = (LANGUAGES as readonly string[]).includes(raw) ? (raw as Language) : "auto";

  try {
    const result = await transcribe(audio, language);
    return Response.json(result);
  } catch (err) {
    if (err instanceof SarvamKeyMissingError) {
      return Response.json({ error: "key not set", provider: "sarvam" }, { status: 501 });
    }
    console.error("[stt]", err);
    return Response.json({ error: "Speech recognition failed" }, { status: 502 });
  }
}
