import "server-only";
import type { z } from "zod";
import { secret } from "../env";
import { chatJson, ProviderHttpError } from "./openai-compat";

// Groq: free-tier backup when Gemini is busy. Fast open models, OpenAI-compatible.
// The free plan limits each model separately (about 1,000 requests a day and
// 8,000 tokens a minute), so we keep a short list and move to the next model
// when one is rate-limited.

export const GROQ_MODELS = (process.env.GROQ_MODELS?.trim() || "openai/gpt-oss-120b,qwen/qwen3.8-27b")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const GROQ_BASE_URL = process.env.GROQ_BASE_URL?.trim() || "https://api.groq.com/openai/v1";

export function hasGroq(): boolean {
  return secret("GROQ_API_KEY") !== undefined;
}

// Per model: skip it until this time after a 429.
const restingUntil = new Map<string, number>();

export async function groqStructured<S extends z.ZodType>(opts: { schema: S; system: string; user: string; maxTokens?: number; timeoutMs?: number }): Promise<z.infer<S>> {
  const ready = GROQ_MODELS.filter((m) => (restingUntil.get(m) ?? 0) <= Date.now());
  if (!ready.length) throw new ProviderHttpError("Groq 429: every model is rate-limited for now", 429);
  const started = Date.now();
  let last: unknown = null;
  for (const model of ready) {
    const left = (opts.timeoutMs ?? 12_000) - (Date.now() - started);
    if (left < 500) break;
    try {
      return await chatJson({ ...opts, timeoutMs: left, name: `Groq ${model}`, baseUrl: GROQ_BASE_URL, apiKey: secret("GROQ_API_KEY")!, model });
    } catch (err) {
      last = err;
      // Rate-limited (per model on the free plan): rest this one, try the next model.
      if (err instanceof ProviderHttpError && err.status === 429) {
        restingUntil.set(model, Date.now() + 60_000);
        continue;
      }
      throw err;
    }
  }
  throw last ?? new ProviderHttpError("Groq 429: out of time", 429);
}
