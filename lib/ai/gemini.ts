import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { secret } from "../env";

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

let client: GoogleGenAI | null = null;

export function hasGemini(): boolean {
  return secret("GEMINI_API_KEY") !== undefined;
}

function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: secret("GEMINI_API_KEY"), httpOptions: { retryOptions: { attempts: 1 } } });
  return client;
}

/** zod → JSON Schema, minus parts Gemini doesn't need ($schema, safe-integer bounds). */
function geminiSchema(schema: z.ZodType): unknown {
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$schema") continue;
      if ((k === "minimum" || k === "maximum") && Math.abs(Number(v)) >= Number.MAX_SAFE_INTEGER) continue;
      out[k] = strip(v);
    }
    return out;
  };
  return strip(z.toJSONSchema(schema));
}

/** One JSON-schema-constrained Gemini call, validated again with zod. */
export async function geminiStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<z.infer<S>> {
  const response = await getClient().models.generateContent({
    model: GEMINI_MODEL,
    contents: opts.user,
    config: {
      systemInstruction: opts.system,
      responseMimeType: "application/json",
      responseJsonSchema: geminiSchema(opts.schema),
      maxOutputTokens: opts.maxTokens ?? 4000,
      thinkingConfig: { thinkingLevel: opts.effort === "high" ? ThinkingLevel.HIGH : ThinkingLevel.LOW },
      abortSignal: AbortSignal.timeout(opts.timeoutMs ?? 12_000), // voice turn: fail fast, rules take over
    },
  });

  const text = response.text;
  if (!text) throw new Error(`Gemini returned no text (${response.candidates?.[0]?.finishReason ?? "unknown"})`);
  return opts.schema.parse(JSON.parse(text));
}
