import "server-only";
import type { z } from "zod";
import { CLAUDE_MODEL, hasClaude, parseStructured as claudeStructured } from "./claude";
import { GEMINI_MODEL, geminiStructured, hasGemini } from "./gemini";

// Provider-agnostic LLM entry point. Picks a provider from the keys in the
// environment (LLM_PROVIDER can force one). With no key at all the callers
// fall back to deterministic rules, so the app still works in demo mode.

export type LlmProvider = "gemini" | "claude";

export function activeProvider(): LlmProvider | null {
  const forced = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (forced === "gemini" && hasGemini()) return "gemini";
  if (forced === "claude" && hasClaude()) return "claude";
  if (hasGemini()) return "gemini";
  if (hasClaude()) return "claude";
  return null;
}

export function hasLlm(): boolean {
  return activeProvider() !== null;
}

export function activeModel(): string | null {
  const p = activeProvider();
  return p === "gemini" ? GEMINI_MODEL : p === "claude" ? CLAUDE_MODEL : null;
}

// After a rate-limit (429) we skip the provider until its quota window resets,
// so voice turns fall back to rules instantly instead of waiting on retries.
let cooldownUntil = 0;

export class LlmUnavailableError extends Error {}

/** For the health check and the dashboard: is the LLM resting after an error? */
export function llmCoolingDown(): boolean {
  return Date.now() < cooldownUntil;
}

function retryAfterMs(err: unknown): number | null {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  // Overloaded (503): back off briefly so the next voice turns don't wait on it too.
  if (status === 503 || /"code":\s*503|UNAVAILABLE|overloaded/i.test(msg)) return 15_000;
  if (status !== 429 && !/"code":\s*429|RESOURCE_EXHAUSTED|rate.?limit/i.test(msg)) return null;
  const secs = msg.match(/retry in ([\d.]+)s/i)?.[1] ?? msg.match(/"retryDelay":\s*"(\d+)s"/)?.[1];
  return Math.min(Number(secs ?? 30) * 1000, 120_000);
}

export async function structured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  /** Give up after this long and let the rules answer (Gemini only). */
  timeoutMs?: number;
}): Promise<z.infer<S>> {
  const provider = activeProvider();
  if (!provider) throw new LlmUnavailableError("No LLM key set");
  if (Date.now() < cooldownUntil) throw new LlmUnavailableError(`${provider} rate-limited, cooling down`);
  try {
    return provider === "gemini" ? await geminiStructured(opts) : await claudeStructured(opts);
  } catch (err) {
    const wait = retryAfterMs(err);
    if (wait !== null) {
      cooldownUntil = Date.now() + wait;
      throw new LlmUnavailableError(`${provider} unavailable, rules answer for the next ${Math.round(wait / 1000)}s`);
    }
    throw err;
  }
}
