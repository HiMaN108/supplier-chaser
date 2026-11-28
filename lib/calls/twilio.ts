import "server-only";
import type { Call, Order, Supplier } from "../db/schema";

// Real outbound calls via Twilio. Implemented in Phase 2b; until then real
// calls are only attempted when Twilio keys and PUBLIC_BASE_URL are set.
export async function startRealCall(call: Call, supplier: Supplier, callOrders: Order[]): Promise<void> {
  void call;
  void supplier;
  void callOrders;
  throw new Error("Real calls are not implemented yet");
}
