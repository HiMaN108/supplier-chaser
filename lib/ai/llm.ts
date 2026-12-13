import "server-only";
import type { z } from "zod";
import { CLAUDE_MODEL, hasClaude, parseStructured as claudeStructured } from "./claude";
import { GEMINI_MODEL, geminiStructured, hasGemini } from "./gemini";
import { hasKimi, KIMI_MODEL, kimiStructured } from "./kimi";
import { GROQ_MODELS, groqStructured, hasGroq } from "./groq";
import { hasMistral, MISTRAL_MODEL, mistralStructured } from "./mistral";

// Provider-agnostic LLM entry point with a fallback chain:
//
//   Gemini  →  Groq (free)  →  Mistral  →  Kimi  →  Claude
//
// With keys set, callers never answer from the scripted rules: they say the AI
// is busy and ask again. The rules are only for running with no keys at all.
//
// Every provider with a key is tried in that order (LLM_PROVIDER can put one
// first). One that fails is skipped for a while (rate limit, overload, no
// balance), so the next request goes straight to the next one instead of
// waiting. With no key at all, callers use rules and the app still works.

export type LlmProvider = "gemini" | "groq" | "mistral" | "kimi" | "claude";

const ORDER: LlmProvider[] = ["gemini", "groq", "mistral", "kimi", "claude"];
const HAS: Record<LlmProvider, () => boolean> = { gemini: hasGemini, groq: hasGroq, mistral: hasMistral, kimi: hasKimi, claude: hasClaude };
const MODEL: Record<LlmProvider, string> = { gemini: GEMINI_MODEL, groq: GROQ_MODELS[0] ?? "groq", mistral: MISTRAL_MODEL, kimi: KIMI_MODEL, claude: CLAUDE_MODEL };

/** Providers with a key, in the order they are tried. */
export function providerChain(): LlmProvider[] {
  const forced = process.env.LLM_PROVIDER?.trim().toLowerCase() as LlmProvider | undefined;
  const order = forced && ORDER.includes(forced) ? [forced, ...ORDER.filter((p) => p !== forced)] : ORDER;
  return order.filter((p) => HAS[p]());
}

/** The first provider in the chain (what normally answers). */
export function activeProvider(): LlmProvider | null {
  return providerChain()[0] ?? null;
}

export function hasLlm(): boolean {
  return activeProvider() !== null;
}

export function activeModel(): string | null {
  const p = activeProvider();
  return p ? MODEL[p] : null;
}

// After an error we skip that provider until it is likely to work again.
const cooldownUntil: Partial<Record<LlmProvider, number>> = {};

export class LlmUnavailableError extends Error {}

/** Providers resting after an error, for the health check. */
export function coolingDown(): LlmProvider[] {
  const now = Date.now();
  return ORDER.filter((p) => (cooldownUntil[p] ?? 0) > now);
}

/** How long to skip a provider after this error, or null to just try the next one. */
function backoffMs(err: unknown): number | null {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  // No balance / quota used up: won't fix itself soon.
  if (status === 402 || /insufficient balance|exceeded_current_quota|suspended|billing|subscription/i.test(msg)) return 10 * 60_000;
  if (status === 401 || status === 403 || /invalid_authentication|api key not valid/i.test(msg)) return 10 * 60_000;
  // Overloaded (503): back off briefly so the next voice turns don't wait on it too.
  if (status === 503 || /"code":\s*503|UNAVAILABLE|overloaded/i.test(msg)) return 15_000;
  if (status === 429 || /"code":\s*429|RESOURCE_EXHAUSTED|rate.?limit/i.test(msg)) {
    const secs = msg.match(/(?:retry|try again) in ([\d.]+)s/i)?.[1] ?? msg.match(/"retryDelay":\s*"(\d+)s"/)?.[1];
    return Math.min(Math.max(1, Number(secs ?? 20)) * 1000, 120_000);
  }
  // Timed out: skip briefly.
  if ((err as { name?: string })?.name === "TimeoutError" || /aborted|timed? ?out/i.test(msg)) return 10_000;
  return null;
}

type StructuredOpts<S extends z.ZodType> = {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  /** Total time for the whole chain; the caller's rules answer after that. */
  timeoutMs?: number;
  /**
   * Nobody is waiting (reading a finished call): retry the first model for a while
   * before using the backups, so Groq's small free quota stays free for the live
   * call and voice commands, where someone is waiting.
   */
  background?: boolean;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function call<S extends z.ZodType>(p: LlmProvider, opts: StructuredOpts<S>, timeoutMs: number): Promise<z.infer<S>> {
  if (p === "gemini") return geminiStructured({ ...opts, timeoutMs });
  if (p === "groq") return groqStructured({ ...opts, timeoutMs });
  if (p === "mistral") return mistralStructured({ ...opts, timeoutMs });
  if (p === "kimi") return kimiStructured({ ...opts, timeoutMs });
  return claudeStructured(opts);
}

/** Runs the chain; returns the answer and which provider gave it. */
export async function structuredWith<S extends z.ZodType>(opts: StructuredOpts<S>): Promise<{ data: z.infer<S>; provider: LlmProvider }> {
  const chain = providerChain();
  if (!chain.length) throw new LlmUnavailableError("No LLM key set");
  const now = Date.now();
  const ready = chain.filter((p) => (cooldownUntil[p] ?? 0) <= now);
  if (!ready.length) throw new LlmUnavailableError(`${chain.join(", ")} resting after errors`);

  const deadline = now + (opts.timeoutMs ?? 20_000);
  let last: unknown = null;

  if (opts.background) {
    // Up to 3 tries on the first model, waiting out its short rest (overload passes in seconds).
    const first = chain[0];
    for (let attempt = 0; attempt < 3; attempt++) {
      const rest = (cooldownUntil[first] ?? 0) - Date.now();
      if (rest > 20_000 || Date.now() + Math.max(rest, 0) > deadline - 15_000) break;
      if (rest > 0) await sleep(rest);
      try {
        return { data: await call(first, opts, 15_000), provider: first };
      } catch (err) {
        last = err;
        const wait = backoffMs(err);
        cooldownUntil[first] = Date.now() + (wait ?? 5_000);
        console.warn(`[llm] background: ${first} failed (${err instanceof Error ? err.message.slice(0, 80) : err}); try ${attempt + 1}/3`);
      }
    }
    // Then the backups, as for everyone else.
    ready.splice(ready.indexOf(first), ready.includes(first) ? 1 : 0);
    if (!ready.length) throw new LlmUnavailableError(`All AI providers failed: ${last instanceof Error ? last.message.slice(0, 160) : "resting"}`);
  }

  for (let i = 0; i < ready.length; i++) {
    const p = ready[i];
    const left = deadline - Date.now();
    if (left < 800) break;
    // Leave the next provider some time: the first gets 60% when others are waiting.
    const budget = i < ready.length - 1 ? Math.max(1500, Math.round(left * 0.6)) : left;
    try {
      return { data: await call(p, opts, budget), provider: p };
    } catch (err) {
      last = err;
      const wait = backoffMs(err);
      if (wait !== null) cooldownUntil[p] = Date.now() + wait;
      const next = ready[i + 1];
      console.warn(`[llm] ${p} failed (${err instanceof Error ? err.message.slice(0, 120) : err})${next ? `; trying ${next}` : ""}${wait ? `; resting ${Math.round(wait / 1000)}s` : ""}`);
    }
  }
  throw new LlmUnavailableError(`All AI providers failed: ${last instanceof Error ? last.message.slice(0, 160) : "out of time"}`);
}

export async function structured<S extends z.ZodType>(opts: StructuredOpts<S>): Promise<z.infer<S>> {
  return (await structuredWith(opts)).data;
}
