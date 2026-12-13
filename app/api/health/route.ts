import { connection } from "next/server";
import { getProviderStatus } from "@/lib/providers";
import { getDb } from "@/lib/db/client";
import { secret } from "@/lib/env";

export async function GET() {
  await connection();
  getDb(); // ensure DB is migrated + seeded
  // resetProtected: the dashboard's "Reset demo" asks for the token first.
  return Response.json({ ok: true, providers: getProviderStatus(), resetProtected: Boolean(secret("DEMO_RESET_TOKEN")) });
}
