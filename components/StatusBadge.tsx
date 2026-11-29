import type { OrderStatus } from "@/lib/db/schema";

// Colours promised in Round 1: Confirmed blue, Dispatched green, Delayed red,
// Unclear amber, No answer grey.
const STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-slate-100 text-slate-700 ring-slate-300" },
  confirmed: { label: "Confirmed", className: "bg-blue-50 text-blue-700 ring-blue-300" },
  dispatched: { label: "Dispatched", className: "bg-green-50 text-green-700 ring-green-300" },
  delayed: { label: "Delayed", className: "bg-red-50 text-red-700 ring-red-300" },
  unclear: { label: "Unclear", className: "bg-amber-50 text-amber-800 ring-amber-300" },
  no_answer: { label: "No answer", className: "bg-gray-200 text-gray-700 ring-gray-400" },
};

/** `label` overrides the default word (e.g. "Skipping" for a tiffin customer). */
export function StatusBadge({ status, label }: { status: OrderStatus; label?: string }) {
  const s = STYLES[status];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.className}`}>
      {label ?? s.label}
    </span>
  );
}
