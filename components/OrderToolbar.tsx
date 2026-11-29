"use client";

import type { OrderFilter } from "@/lib/order-filters";
import type { OrderStatus } from "@/lib/db/schema";

export const FILTER_CHIPS: { id: OrderFilter; label: string; dot?: string }[] = [
  { id: "all", label: "All" },
  { id: "at_risk", label: "At risk", dot: "bg-red-500" },
  { id: "pending", label: "Pending", dot: "bg-slate-400" },
  { id: "confirmed", label: "Confirmed", dot: "bg-blue-500" },
  { id: "dispatched", label: "Dispatched", dot: "bg-green-500" },
  { id: "delayed", label: "Delayed", dot: "bg-red-500" },
  { id: "unclear", label: "Unclear", dot: "bg-amber-500" },
  { id: "no_answer", label: "No answer", dot: "bg-gray-500" },
];

/** Search box + status chips with live counts. */
export function OrderToolbar({
  query,
  onQuery,
  filter,
  onFilter,
  counts,
  labels,
}: {
  query: string;
  onQuery: (q: string) => void;
  filter: OrderFilter;
  onFilter: (f: OrderFilter) => void;
  counts: Record<string, number>;
  /** Status words for the open tab ("Skipping", "Rescheduled", ...). */
  labels: Record<OrderStatus, string>;
}) {
  const active = filter !== "all" || query.trim() !== "";
  // Stat-card-only filters ("Open", "Due 7d") have no chip; show them as a removable tag.
  const hidden = FILTER_CHIPS.some((c) => c.id === filter) ? null : filter === "open" ? "Open orders" : filter === "due7" ? "Due in 7 days, unconfirmed" : null;

  return (
    <div className="mb-3 space-y-3">
      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search orders</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search by name, number, item or area…"
            className="h-11 w-full rounded-xl border-2 border-ink bg-white pl-10 pr-3 text-sm outline-none transition placeholder:text-mute focus:shadow-[3px_3px_0_#c9a6f2]"
          />
        </label>
        {active && (
          <button
            onClick={() => {
              onQuery("");
              onFilter("all");
            }}
            className="h-11 shrink-0 rounded-xl border-2 border-ink bg-cream px-3 text-sm font-semibold hover:bg-white"
          >
            Clear
          </button>
        )}
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by status">
        {hidden && (
          <button onClick={() => onFilter("all")} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-lime px-3 text-sm font-semibold">
            {hidden} <span aria-hidden>✕</span>
          </button>
        )}
        {FILTER_CHIPS.map((c) => {
          const on = filter === c.id;
          return (
            <button
              key={c.id}
              onClick={() => onFilter(c.id)}
              aria-pressed={on}
              className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-3 text-sm font-semibold transition ${
                on ? "border-ink bg-ink text-cream" : "border-line bg-white text-ink-2 hover:border-ink"
              }`}
            >
              {c.dot && <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden />}
              {c.id in labels ? labels[c.id as OrderStatus] : c.label}
              <span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-cream-2 text-mute"}`}>{counts[c.id] ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
