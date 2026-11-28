"use client";

import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import type { OrderWithSupplier, Summary } from "@/lib/orders";
import type { ProviderStatus } from "@/lib/providers";

const LANGS = ["Auto", "हिंदी", "தமிழ்", "ગુજરાતી", "ਪੰਜਾਬੀ", "English"] as const;

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export default function Home() {
  const [orders, setOrders] = useState<OrderWithSupplier[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [lang, setLang] = useState<(typeof LANGS)[number]>("Auto");

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/orders", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (!alive) return;
          setOrders(data.orders);
          setSummary(data.summary);
        })
        .catch(() => {});
    load();
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => alive && setProviders(d.providers))
      .catch(() => {});
    const t = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col pb-40">
      <header className="sticky top-0 z-10 bg-slate-900 px-4 pb-4 pt-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Supplier Chaser</h1>
            <p className="text-sm text-slate-300">ABC Auto Parts · Purchase desk</p>
          </div>
          <ProviderChips providers={providers} />
        </div>

        {summary && (
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            <Stat label="Open" value={summary.open} />
            <Stat label="Due 7d" value={summary.dueThisWeekUnconfirmed} tone="amber" />
            <Stat label="Delayed" value={summary.byStatus.delayed} tone="red" />
            <Stat label="At risk" value={summary.atRisk} tone="red" />
          </div>
        )}
      </header>

      <section className="px-4 pt-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Open purchase orders</h2>
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {o.poNumber} · <span className="font-normal text-slate-600">{o.supplier.name}</span>
                  </p>
                  <p className="truncate text-sm text-slate-600">
                    {o.item} · {o.quantity.toLocaleString("en-IN")} {o.unit}
                  </p>
                </div>
                <StatusBadge status={o.status} />
              </div>
              <div className="mt-2 flex gap-4 text-xs text-slate-500">
                <span>Due {formatDate(o.dueDate)}</span>
                {o.promisedDate && <span>Promised {formatDate(o.promisedDate)}</span>}
                <span>{o.supplier.city}</span>
              </div>
              {o.lastQuote && <p className="mt-1 text-xs italic text-slate-500">“{o.lastQuote}”</p>}
            </li>
          ))}
        </ul>
      </section>

      {/* Voice dock: mic wiring lands in Phase 1 */}
      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 pb-6 pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4">
          <div className="flex gap-1.5 overflow-x-auto">
            {LANGS.map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${
                  lang === l ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            aria-label="Speak a command"
            className="flex h-20 w-20 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor" aria-hidden>
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
            </svg>
          </button>
          <p className="text-center text-sm text-slate-500">
            “Is hafte due wale unconfirmed orders ke suppliers ko call karo”
          </p>
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "amber" | "red" }) {
  const color = tone === "red" ? "text-red-300" : tone === "amber" ? "text-amber-300" : "text-white";
  return (
    <div className="rounded-lg bg-slate-800 py-2">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-[11px] text-slate-400">{label}</p>
    </div>
  );
}

function ProviderChips({ providers }: { providers: ProviderStatus | null }) {
  if (!providers) return null;
  const live = providers.claude || providers.sarvam || providers.twilioVoice;
  return (
    <span
      title={`Claude: ${providers.claude ? "on" : "key not set"} · Sarvam: ${providers.sarvam ? "on" : "key not set"} · Twilio: ${providers.twilioVoice ? "on" : "key not set"}`}
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${live ? "bg-green-500/20 text-green-300" : "bg-amber-500/20 text-amber-200"}`}
    >
      {live ? "Live mode" : "Demo mode"}
    </span>
  );
}
