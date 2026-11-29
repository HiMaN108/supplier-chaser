import { connection } from "next/server";
import { todayStats } from "@/lib/stats";
import { DEFAULT_BUSINESS, isBusinessId } from "@/lib/business";

// GET /api/stats?business=tiffin: what the assistant did today.
export async function GET(req: Request) {
  await connection();
  const b = new URL(req.url).searchParams.get("business");
  return Response.json(todayStats(isBusinessId(b) ? b : DEFAULT_BUSINESS));
}
