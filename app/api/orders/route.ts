import { connection } from "next/server";
import { getSummary, listOrders } from "@/lib/orders";
import { DEFAULT_BUSINESS, isBusinessId, isContactRole, rolesOf } from "@/lib/business";

// GET /api/orders?business=tiffin&role=customer
export async function GET(req: Request) {
  await connection();
  const params = new URL(req.url).searchParams;
  const b = params.get("business");
  const r = params.get("role");
  const business = isBusinessId(b) ? b : DEFAULT_BUSINESS;
  const role = isContactRole(r) && rolesOf(business).includes(r) ? r : "supplier";
  const orders = listOrders({ business, role });
  return Response.json({ business, role, orders, summary: getSummary(orders) });
}
