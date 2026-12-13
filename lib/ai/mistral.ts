import "server-only";
import type { z } from "zod";
import { secret } from "../env";
import { chatJson } from "./openai-compat";

// Mistral: backup model when Gemini and Groq are busy. OpenAI-compatible API.

export const MISTRAL_MODEL = process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest";
const MISTRAL_BASE_URL = process.env.MISTRAL_BASE_URL?.trim() || "https://api.mistral.ai/v1";

export function hasMistral(): boolean {
  return secret("MISTRAL_API_KEY") !== undefined;
}

export function mistralStructured<S extends z.ZodType>(opts: { schema: S; system: string; user: string; maxTokens?: number; timeoutMs?: number }): Promise<z.infer<S>> {
  return chatJson({ ...opts, name: "Mistral", baseUrl: MISTRAL_BASE_URL, apiKey: secret("MISTRAL_API_KEY")!, model: MISTRAL_MODEL });
}
