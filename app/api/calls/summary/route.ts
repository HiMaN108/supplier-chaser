import { connection } from "next/server";
import { batchSummary } from "@/lib/calls/summary";
import { LANGUAGES, type Language } from "@/lib/db/schema";

// GET /api/calls/summary?batchId=...&lang=hi
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const batchId = url.searchParams.get("batchId");
  if (!batchId) return Response.json({ error: "batchId required" }, { status: 400 });
  const raw = url.searchParams.get("lang") ?? "hi";
  const lang = ((LANGUAGES as readonly string[]).includes(raw) ? raw : "hi") as Language;
  return Response.json(batchSummary(batchId, lang));
}
