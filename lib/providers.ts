import "server-only";

// Which external providers are configured. Every feature must degrade
// gracefully when its key is missing: the app has to start and work in
// "demo mode" with no .env at all (hackathon hard requirement).

export type ProviderStatus = {
  claude: boolean;
  sarvam: boolean;
  twilioVoice: boolean;
  twilioWhatsapp: boolean;
  publicUrl: boolean;
};

const has = (...keys: string[]) => keys.every((k) => Boolean(process.env[k]?.trim()));

export function getProviderStatus(): ProviderStatus {
  return {
    claude: has("ANTHROPIC_API_KEY"),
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
