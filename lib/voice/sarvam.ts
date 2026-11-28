import "server-only";
import type { Language } from "../db/schema";
import { secret } from "../env";
import { BCP47, fromBcp47 } from "./languages";

const BASE = "https://api.sarvam.ai";

export class SarvamKeyMissingError extends Error {
  constructor() {
    super("SARVAM_API_KEY not set");
  }
}

function key(): string {
  const k = secret("SARVAM_API_KEY");
  if (!k) throw new SarvamKeyMissingError();
  return k;
}

async function sarvamError(res: Response): Promise<Error> {
  let detail = res.statusText;
  try {
    const body = await res.json();
    detail = body?.error?.message ?? JSON.stringify(body);
  } catch {}
  return new Error(`Sarvam ${res.status}: ${detail}`);
}

export type SttResult = {
  transcript: string;
  language: Language | null;
  languageProbability: number | null;
};

/**
 * Speech-to-text with Saaras. `codemix` mode keeps Hinglish as people speak it
 * ("PO 4521 ka status check karo") instead of forcing one script.
 */
export async function transcribe(audio: Blob, language: Language | "auto"): Promise<SttResult> {
  const form = new FormData();
  // Browsers label recordings like "audio/webm;codecs=opus"; Sarvam only
  // accepts the bare type ("audio/webm"), so strip parameters before upload.
  const baseType = (audio.type.split(";")[0] || "audio/webm").trim().toLowerCase();
  const ext = baseType.includes("ogg") ? "ogg" : baseType.includes("mp4") ? "m4a" : baseType.includes("wav") ? "wav" : baseType.includes("mpeg") ? "mp3" : "webm";
  form.append("file", new Blob([await audio.arrayBuffer()], { type: baseType }), `speech.${ext}`);
  form.append("model", "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", language === "auto" ? "unknown" : BCP47[language]);
  form.append(
    "keyterms",
    JSON.stringify(["PO", "dispatch", "supplier", "order", "WhatsApp", "confirm", "delay"]),
  );

  const res = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key() },
    body: form,
  });
  if (!res.ok) throw await sarvamError(res);
  const data = (await res.json()) as {
    transcript?: string;
    language_code?: string | null;
    language_probability?: number | null;
  };
  return {
    transcript: (data.transcript ?? "").trim(),
    language: fromBcp47(data.language_code),
    languageProbability: data.language_probability ?? null,
  };
}

// Sarvam speakers are lowercase. The assistant uses a female voice; replayed
// simulated suppliers get a male voice so the two sides are easy to tell apart.
const SPEAKERS = { agent: "priya", supplier: "rahul" } as const;
export type Voice = keyof typeof SPEAKERS;

/** Text-to-speech with Bulbul. Returns base64 MP3. */
export async function synthesize(text: string, language: Language, voice: Voice = "agent"): Promise<string> {
  const res = await fetch(`${BASE}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      text: text.slice(0, 2500),
      language_code: BCP47[language],
      model: "bulbul:v3",
      speaker: SPEAKERS[voice],
      pace: 1.05,
      speech_sample_rate: 22050,
      output_audio_codec: "mp3",
    }),
  });
  if (!res.ok) throw await sarvamError(res);
  const data = (await res.json()) as { audios?: string[] };
  const audio = data.audios?.[0];
  if (!audio) throw new Error("Sarvam returned no audio");
  return audio;
}
