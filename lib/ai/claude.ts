import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { secret } from "../env";

export const CLAUDE_MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";

let client: Anthropic | null = null;

export function hasClaude(): boolean {
  return secret("ANTHROPIC_API_KEY") !== undefined;
}

function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: secret("ANTHROPIC_API_KEY"), timeout: 30_000, maxRetries: 1 });
  return client;
}

/**
 * One structured-output call: Claude's reply is validated against `schema`.
 * Voice turns need to feel quick, so effort is low by default.
 * Server-side fallbacks re-run the request on another model if the first declines.
 */
export async function parseStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<z.infer<S>> {
  const response = await getClient().beta.messages.parse({
    model: CLAUDE_MODEL,
    max_tokens: opts.maxTokens ?? 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(opts.schema) },
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });

  if (response.stop_reason === "refusal") throw new Error("Claude declined the request");
  if (response.parsed_output == null) throw new Error(`Claude returned no parsable output (${response.stop_reason})`);
  return response.parsed_output as z.infer<S>;
}
