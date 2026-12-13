import "server-only";
import type { z } from "zod";
import { secret } from "../env";
import { chatJson } from "./openai-compat";

// Kimi (Moonshot AI): a paid backup model. OpenAI-compatible API.

export const KIMI_MODEL = process.env.KIMI_MODEL?.trim() || "kimi-k3";
const KIMI_BASE_URL = process.env.KIMI_BASE_URL?.trim() || "https://api.moonshot.ai/v1";

export function hasKimi(): boolean {
  return secret("KIMI_API_KEY") !== undefined;
}

export function kimiStructured<S extends z.ZodType>(opts: { schema: S; system: string; user: string; maxTokens?: number; timeoutMs?: number }): Promise<z.infer<S>> {
  return chatJson({ ...opts, name: "Kimi", baseUrl: KIMI_BASE_URL, apiKey: secret("KIMI_API_KEY")!, model: KIMI_MODEL });
}
