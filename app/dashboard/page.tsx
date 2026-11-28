"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CallBoard } from "@/components/CallBoard";
import { Logo } from "@/components/site/Logo";
import { Sticker } from "@/components/site/Sticker";
import { OrderList } from "@/components/OrderList";
import { OrderToolbar, FILTER_CHIPS } from "@/components/OrderToolbar";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { matchesFilter, matchesQuery, type OrderFilter } from "@/lib/order-filters";
import type { OrderWithSupplier, Summary } from "@/lib/orders";
import type { ProviderStatus } from "@/lib/providers";
import type { Language } from "@/lib/db/schema";

export default function Home() {
  const [orders, setOrders] = useState<OrderWithSupplier[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [highlight, setHighlight] = useState<Set<number>>(new Set());
  const [batch, setBatch] = useState<{ id: string; language: Language } | null>(null);
  const [announcement, setAnnouncement] = useState<{ id: string; text: string } | null>(null);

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

  const [filter, setFilter] = useState<OrderFilter>("all");
  const [query, setQuery] = useState("");

  // Counts per chip reflect the search, so you can see where matches are.
  const searched = useMemo(() => orders.filter((o) => matchesQuery(o, query)), [orders, query]);
  const counts = useMemo(
    () => Object.fromEntries(FILTER_CHIPS.map((c) => [c.id, searched.filter((o) => matchesFilter(o, c.id)).length])),
    [searched],
  );
  const shown = useMemo(() => searched.filter((o) => matchesFilter(o, filter)), [searched, filter]);
  const pickStat = (f: OrderFilter) => setFilter((cur) => (cur === f ? "all" : f));

  // The assistant's highlights must be visible, so they clear any filter.
  const onHighlight = useCallback((ids: number[]) => {
    setHighlight(new Set(ids));
    if (ids.length) {
      setFilter("all");
      setQuery("");
    }
  }, []);
  const onCallsQueued = useCallback((id: string, language: Language) => setBatch({ id, language }), []);
  const onBatchDone = useCallback((text: string) => setAnnouncement({ id: `${Date.now()}`, text }), []);

  return (
    <main className="flex min-h-dvh flex-col pb-72 lg:pb-10">
      {/* Slim bar stays pinned while the page scrolls. */}
      <div className="sticky top-0 z-30 border-b border-white/10 bg-night/95 text-white backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:h-16 lg:px-8">
          <Logo />
          <nav className="flex items-center gap-2 sm:gap-5">
            <Link href="/vision" className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-white/60 hover:text-white md:block">Vision</Link>
            <Link href="/supplier" className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-white/60 hover:text-white md:block">Supplier phone</Link>
            <ProviderChip providers={providers} />
          </nav>
        </div>
      </div>

      <header className="relative bg-night text-white lg:rounded-b-[3rem]">
        <div className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block lg:rounded-b-[3rem]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(3,79,70,0.9),transparent_60%)]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pb-4 pt-2 lg:px-8 lg:pb-10 lg:pt-6">
          <div className="hidden items-end justify-between gap-4 lg:flex">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">ABC Auto Parts · Purchase desk</p>
              <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.03em]">
                Good to see you. <span className="font-serif font-normal italic text-lav">Who are we chasing today?</span>
              </h1>
            </div>
            <Sticker tone="lime" rotate={3}>🎙️ try: “chase all orders due this week”</Sticker>
          </div>
          <h1 className="text-sm text-white/60 lg:hidden">ABC Auto Parts · Purchase desk</h1>

          {summary && (
            <div className="mt-3 grid grid-cols-4 gap-2 text-center lg:mt-8 lg:gap-4 lg:text-left">
              <Stat label="Open" value={summary.open} active={filter === "open"} onClick={() => pickStat("open")} />
              <Stat label="Due 7d" longLabel="Due in 7 days, unconfirmed" value={summary.dueThisWeekUnconfirmed} tone="amber" active={filter === "due7"} onClick={() => pickStat("due7")} />
              <Stat label="Delayed" value={summary.byStatus.delayed} tone="red" active={filter === "delayed"} onClick={() => pickStat("delayed")} />
              <Stat label="At risk" longLabel="At risk of missing due date" value={summary.atRisk} tone="red" active={filter === "at_risk"} onClick={() => pickStat("at_risk")} />
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8 lg:px-8 lg:pt-6">
        <div className="min-w-0">
          {batch && <CallBoard key={batch.id} batchId={batch.id} language={batch.language} onDone={onBatchDone} />}

          <section className="px-4 pt-4 lg:px-0 lg:pt-0">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-mute">Purchase orders</h2>
              <span className="text-xs text-mute">
                {shown.length === orders.length ? `${orders.length} orders` : `${shown.length} of ${orders.length} orders`}
              </span>
            </div>
            <OrderToolbar query={query} onQuery={setQuery} filter={filter} onFilter={setFilter} counts={counts} />
            {shown.length > 0 ? (
              <OrderList key={`${filter}|${query}`} orders={shown} highlight={highlight} />
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-line bg-white px-6 py-12 text-center">
                <p className="text-3xl" aria-hidden>🔍</p>
                <p className="mt-2 font-display text-lg font-bold">{orders.length ? "No orders match" : "Loading orders…"}</p>
                {orders.length > 0 && <p className="mt-1 text-sm text-mute">Try another word or clear the filters.</p>}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <VoiceAssistant sarvam={Boolean(providers?.sarvam)} onHighlight={onHighlight} onCallsQueued={onCallsQueued} announcement={announcement} />
        </aside>
      </div>
    </main>
  );
}

function Stat({ label, longLabel, value, tone, active, onClick }: { label: string; longLabel?: string; value: number; tone?: "amber" | "red"; active: boolean; onClick: () => void }) {
  const color = tone === "red" ? "text-pink" : tone === "amber" ? "text-peach" : "text-white";
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      title={active ? "Show all orders" : `Show only: ${longLabel ?? label}`}
      className={`rounded-xl border py-2 transition lg:rounded-2xl lg:px-5 lg:py-4 lg:text-left ${
        active ? "border-lime bg-lime/15 ring-2 ring-lime" : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
      }`}
    >
      <p className={`font-display text-2xl font-bold lg:text-4xl ${color}`}>{value}</p>
      <p className="text-[11px] text-mute lg:hidden">{label}</p>
      <p className="hidden text-xs text-mute lg:block">{longLabel ?? label}</p>
    </button>
  );
}

function ProviderChip({ providers }: { providers: ProviderStatus | null }) {
  if (!providers) return null;
  const live = Boolean(providers.llm) || providers.sarvam || providers.twilioVoice;
  const line = (name: string, on: boolean) => `${name}: ${on ? "connected" : "key not set"}`;
  return (
    <span
      title={[line(`AI (${providers.llm ?? "Gemini/Claude"})`, Boolean(providers.llm)), line("Sarvam", providers.sarvam), line("Twilio", providers.twilioVoice)].join("\n")}
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${live ? "bg-mint/15 text-mint" : "bg-peach/20 text-peach"}`}
    >
      <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${live ? "bg-mint" : "bg-peach"}`} />
      {live ? "Live mode" : "Demo mode"}
    </span>
  );
}
