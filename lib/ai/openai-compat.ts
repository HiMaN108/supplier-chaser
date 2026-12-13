import "server-only";
import { z } from "zod";

// One JSON-mode chat call to an OpenAI-compatible API (Groq, Kimi). The schema
// is described in the system prompt and the answer is validated with zod, the
// same contract as the Gemini and Claude clients.

/** An HTTP error from a provider, with the status so the caller can back off. */
export class ProviderHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function chatJson<S extends z.ZodType>(opts: {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  schema: S;
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
  /** false: plain text, JSON pulled out of the reply (when a model's JSON mode fails). */
  jsonMode?: boolean;
}): Promise<z.infer<S>> {
  const jsonMode = opts.jsonMode ?? true;
  const schema = JSON.stringify(z.toJSONSchema(opts.schema));
  const res = await fetch(`${opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: opts.maxTokens ?? 2000,
      temperature: 0.2,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: `${opts.system}\n\nReply with ONE JSON object and nothing else. It must match this JSON Schema:\n${schema}` },
        { role: "user", content: opts.user },
      ],
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 12_000),
  });

  const body = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    error?: { message?: string; type?: string; code?: string };
  } | null;
  if (!res.ok) {
    const e = body?.error;
    throw new ProviderHttpError(`${opts.name} ${res.status}: ${e?.type ?? e?.code ?? ""} ${e?.message ?? ""}`.trim(), res.status);
  }
  const text = body?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${opts.name} returned no text (${body?.choices?.[0]?.finish_reason ?? "unknown"})`);
  return opts.schema.parse(JSON.parse(jsonMode ? text : extractJson(text)));
}

/** The first {...} object in a reply that may have words or a code fence around it. */
export function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in the reply");
  return text.slice(start, end + 1);
}
