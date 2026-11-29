"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "./StatusBadge";
import { TrustPill } from "./TrustPill";
import { ImpactTag } from "./ImpactTag";
import type { OrderWithSupplier } from "@/lib/orders";
import type { RoleConfig } from "@/lib/business";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

const PAGE_SIZE = 8;

/** Cards on phones, a table on wide screens, paginated. */
export function OrderList({ orders, highlight, role }: { orders: OrderWithSupplier[]; highlight: Set<number>; role: RoleConfig }) {
  const router = useRouter();
  const [dueWord, promisedWord] = role.dateColumn.split(" → ");
  const showQty = role.variant !== "patient"; // an appointment is always one visit
  const [page, setPage] = useState(1);
  const [seenHighlight, setSeenHighlight] = useState(highlight);

  const pages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE));
  // When the assistant highlights orders, jump to the page with the first one.
  if (highlight !== seenHighlight) {
    setSeenHighlight(highlight);
    const first = orders.findIndex((o) => highlight.has(o.id));
    if (first >= 0) setPage(Math.floor(first / PAGE_SIZE) + 1);
  }
  const current = Math.min(page, pages); // orders refresh every few seconds; never point past the end
  const start = (current - 1) * PAGE_SIZE;
  const visible = orders.slice(start, start + PAGE_SIZE);

  return (
    <>
      <ul className="grid gap-2 md:grid-cols-2 lg:hidden">
        {visible.map((o) => (
          <li key={o.id}>
            <Link
              href={`/orders/${o.id}`}
              className={`block h-full rounded-2xl bg-white p-3.5 shadow-sm ring-1 transition active:scale-[0.99] ${
                highlight.has(o.id) ? "ring-2 ring-peach" : "ring-line"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {o.poNumber} · <span className="font-normal text-ink-2">{o.supplier.name}</span>
                    {o.brokenPromises > 0 && (
                    <span className="ml-1.5 whitespace-nowrap rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700" title="Promises broken on this order">
                      ↻ broke {o.brokenPromises}
                    </span>
                  )}
                  </p>
                  <p className="truncate text-sm text-ink-2">
                    {o.item}
                    {showQty && ` · ${o.quantity.toLocaleString("en-IN")} ${o.unit}`}
                  </p>
                </div>
                <StatusBadge status={o.status} label={role.labels.en[o.status]} />
              </div>
              <ImpactTag impact={o.impact} className="mt-1.5" />
              {o.trust && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-mute">
                  <TrustPill trust={o.trust} /> {o.trust.label}
                </p>
              )}
              <div className="mt-2 flex gap-4 text-xs text-mute">
                <span>{dueWord} {formatDate(o.dueDate)}</span>
                {o.promisedDate && o.promisedDate !== o.dueDate && <span>{promisedWord} {formatDate(o.promisedDate)}</span>}
                <span>{o.supplier.city}</span>
              </div>
              {o.lastQuote && <p className="mt-1 line-clamp-2 text-xs italic text-mute">“{o.lastQuote}”</p>}
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-2xl border-2 border-ink bg-white shadow-[5px_5px_0_#1a1a1a] lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b-2 border-ink bg-lav text-xs uppercase tracking-wide text-ink">
            <tr>
              <th className="py-3 pl-4 pr-3 font-semibold">{role.refColumn}</th>
              <th className="px-3 py-3 font-semibold">{role.contact.en}</th>
              <th className="px-3 py-3 font-semibold">{role.itemColumn}</th>
              <th className="px-3 py-3 font-semibold">At stake</th>
              <th className="whitespace-nowrap px-3 py-3 font-semibold">{role.dateColumn}</th>
              <th className="px-3 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((o) => (
              <tr
                key={o.id}
                onClick={() => router.push(`/orders/${o.id}`)}
                className={`cursor-pointer align-top transition hover:bg-cream-2 ${highlight.has(o.id) ? "bg-lav/50 hover:bg-lav" : ""}`}
              >
                <td className="whitespace-nowrap py-3 pl-4 pr-3 font-semibold">
                  <Link href={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                    {o.poNumber}
                  </Link>
                </td>
                <td className="min-w-48 px-3 py-3">
                  <p className="font-medium">{o.supplier.name}</p>
                  <p className="text-xs text-mute">
                    {o.supplier.city} · {LANGUAGE_NAMES[o.supplier.language]}
                  </p>
                  {(o.trust || o.brokenPromises > 0) && (
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-mute">
                      {o.trust && <TrustPill trust={o.trust} compact />}
                      {o.brokenPromises > 0 && (
                        <span className="whitespace-nowrap rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700" title="Promises broken on this order">
                          ↻ broke {o.brokenPromises}
                        </span>
                      )}
                      {o.trust && <span>{o.trust.label}</span>}
                    </p>
                  )}
                </td>
                <td className="min-w-32 px-3 py-3">
                  <p>{o.item}</p>
                  {showQty && (
                    <p className="text-xs tabular-nums text-mute">
                      {o.quantity.toLocaleString("en-IN")} {o.unit}
                    </p>
                  )}
                  {o.lastQuote && <p className="mt-0.5 line-clamp-1 max-w-xs text-xs italic text-mute">“{o.lastQuote}”</p>}
                </td>
                <td className="min-w-28 max-w-44 px-3 py-3">
                  <ImpactTag impact={o.impact} />
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {formatDate(o.dueDate)}
                  {o.promisedDate && o.promisedDate !== o.dueDate && (
                    <span className={o.promisedDate > o.dueDate ? "text-red-600" : "text-mute"}> → {formatDate(o.promisedDate)}</span>
                  )}
                </td>
                <td className="py-3 pl-3 pr-4">
                  <StatusBadge status={o.status} label={role.labels.en[o.status]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {orders.length > PAGE_SIZE && (
        <Pagination page={current} pages={pages} from={start + 1} to={start + visible.length} total={orders.length} onPage={setPage} />
      )}
    </>
  );
}

/** 1 … 4 5 6 … 12: first, last and the neighbours of the current page. */
function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}

function Pagination({ page, pages, from, to, total, onPage }: { page: number; pages: number; from: number; to: number; total: number; onPage: (p: number) => void }) {
  const btn = "flex h-10 min-w-10 items-center justify-center rounded-xl border-2 border-ink px-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-30";
  return (
    <nav aria-label="List pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-mute">
        Showing <b className="text-ink">{from}–{to}</b> of {total}
      </p>
      <div className="flex items-center gap-1.5">
        <button onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Previous page" className={`${btn} bg-white hover:bg-cream-2`}>
          ←
        </button>
        {pageList(page, pages).map((p, i) =>
          p === "…" ? (
            <span key={`gap${i}`} className="px-1 text-mute" aria-hidden>
              …
            </span>
          ) : (
          <button
            key={p}
            onClick={() => onPage(p)}
            aria-current={p === page ? "page" : undefined}
            className={`${btn} ${p === page ? "bg-ink text-cream shadow-[3px_3px_0_#ffa946]" : "bg-white hover:bg-lav"}`}
          >
            {p}
          </button>
          ),
        )}
        <button onClick={() => onPage(page + 1)} disabled={page === pages} aria-label="Next page" className={`${btn} bg-white hover:bg-cream-2`}>
          →
        </button>
      </div>
    </nav>
  );
}
