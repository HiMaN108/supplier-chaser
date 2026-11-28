import { connection } from "next/server";
import { getSummary, listOrders } from "@/lib/orders";

export async function GET() {
  await connection();
  const orders = listOrders();
  return Response.json({ orders, summary: getSummary(orders) });
}
