import "server-only";
import { activeProvider, type LlmProvider } from "./ai/llm";
import { hasSecrets } from "./env";

// Which external providers are configured. Every feature must degrade
// gracefully when its key is missing: the app has to start and work in
// "demo mode" with no .env at all (hackathon hard requirement).

export type ProviderStatus = {
  llm: LlmProvider | null;
  gemini: boolean;
  claude: boolean;
  groq: boolean;
  mistral: boolean;
  kimi: boolean;
  sarvam: boolean;
  twilioVoice: boolean;
  twilioWhatsapp: boolean;
  publicUrl: boolean;
};

const has = hasSecrets;

export function getProviderStatus(): ProviderStatus {
  return {
    llm: activeProvider(),
    gemini: has("GEMINI_API_KEY"),
    claude: has("ANTHROPIC_API_KEY"),
    groq: has("GROQ_API_KEY"),
    mistral: has("MISTRAL_API_KEY"),
    kimi: has("KIMI_API_KEY"),
    sarvam: has("SARVAM_API_KEY"),
    twilioVoice: has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"),
    twilioWhatsapp: has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM"),
    publicUrl: has("PUBLIC_BASE_URL"),
  };
}

/** Real phone calls need Twilio plus a public URL for its webhooks. */
export function canPlaceRealCalls(): boolean {
  const p = getProviderStatus();
  return p.twilioVoice && p.publicUrl;
}
