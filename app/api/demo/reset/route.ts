import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db/client";
import { resetAndSeed } from "@/lib/db/seed";
import { secret } from "@/lib/env";

// Restores the seed data so the demo can be replayed from a clean state.
//
// On a shared deployment anyone with the link could wipe the demo while
// someone else is using it, so when DEMO_RESET_TOKEN is set the request must
// carry it (header `x-reset-token`, or `?token=`). Locally and in Docker with no
// token set, reset stays open, so the no-keys demo works as before.

function allowed(req: Request): boolean {
  const token = secret("DEMO_RESET_TOKEN");
  if (!token) return true;
  const given = req.headers.get("x-reset-token") ?? new URL(req.url).searchParams.get("token") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!allowed(req)) {
    return Response.json({ ok: false, error: "Reset is protected on this deployment. Send the reset token in the x-reset-token header." }, { status: 401 });
  }
  resetAndSeed(getDb());
  return Response.json({ ok: true });
}
