import type { PromiseRow, PromiseStatus } from "./db/schema";
import { todayISO } from "./dates";

// Pure promise rules, shared by the server and the order page. Client-safe.

/**
 * A promise still marked "open" whose date has passed without the goods
 * leaving is broken, even before anyone calls again.
 */
export function effectiveStatus(p: Pick<PromiseRow, "status" | "promisedDate">, opts: { dispatched: boolean; today?: string }): PromiseStatus {
  if (p.status !== "open") return p.status;
  if (!opts.dispatched && p.promisedDate < (opts.today ?? todayISO())) return "broken";
  return "open";
}

export type PromiseView = Pick<PromiseRow, "id" | "orderId" | "callId" | "promisedDate" | "quantity" | "quote" | "note" | "madeAt" | "resolvedAt"> & {
  status: PromiseStatus;
};
