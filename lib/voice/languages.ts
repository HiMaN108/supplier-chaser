import type { Language } from "../db/schema";

// Shared between client and server.

export const LANGUAGE_CHIPS = [
  { id: "auto", label: "Auto" },
  { id: "hi", label: "हिंदी" },
  { id: "ta", label: "தமிழ்" },
  { id: "gu", label: "ગુજરાતી" },
  { id: "pa", label: "ਪੰਜਾਬੀ" },
  { id: "bn", label: "বাংলা" },
  { id: "en", label: "English" },
] as const;

export type LanguageChoice = (typeof LANGUAGE_CHIPS)[number]["id"];

/** BCP-47 codes used by Sarvam and the Web Speech API. */
export const BCP47: Record<Language, string> = {
  hi: "hi-IN",
  ta: "ta-IN",
  gu: "gu-IN",
  pa: "pa-IN",
  mr: "mr-IN",
  bn: "bn-IN",
  en: "en-IN",
};

export const LANGUAGE_NAMES: Record<Language, string> = {
  hi: "Hindi",
  ta: "Tamil",
  gu: "Gujarati",
  pa: "Punjabi",
  mr: "Marathi",
  bn: "Bengali",
  en: "English",
};

export function fromBcp47(code: string | null | undefined): Language | null {
  if (!code) return null;
  const base = code.split("-")[0].toLowerCase();
  return (Object.keys(BCP47) as Language[]).find((l) => l === base) ?? null;
}

/** Speech recognition locale for a chip. "Auto" uses hi-IN, which also handles Hinglish. */
export function recognitionLocale(choice: LanguageChoice): string {
  return choice === "auto" ? "hi-IN" : BCP47[choice];
}
