import { connection } from "next/server";
import { getProviderStatus } from "@/lib/providers";
import { getDb } from "@/lib/db/client";

export async function GET() {
  await connection();
  getDb(); // ensure DB is migrated + seeded
  return Response.json({ ok: true, providers: getProviderStatus() });
}
