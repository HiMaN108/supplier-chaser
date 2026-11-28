import { getDb } from "@/lib/db/client";
import { resetAndSeed } from "@/lib/db/seed";

// Restores the seed data so the demo can be replayed from a clean state.
export async function POST() {
  resetAndSeed(getDb());
  return Response.json({ ok: true });
}
