"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CallBoard } from "@/components/CallBoard";
import { Logo } from "@/components/site/Logo";
import { Sticker } from "@/components/site/Sticker";
import { OrderList } from "@/components/OrderList";
import { OrderToolbar, FILTER_CHIPS } from "@/components/OrderToolbar";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { ResetDemo } from "@/components/ResetDemo";
import { matchesFilter, matchesQuery, type OrderFilter } from "@/lib/order-filters";
import { formatStake } from "@/lib/impact";
import { formatDuration, TIME_SAVED_ASSUMPTION } from "@/lib/time-saved";
import type { DayStats } from "@/lib/stats";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";
import type { OrderWithSupplier, Summary } from "@/lib/orders";
import type { ProviderStatus } from "@/lib/providers";
import type { Language } from "@/lib/db/schema";
import { BUSINESS_IDS, BUSINESSES, DEFAULT_BUSINESS, isBusinessId, isContactRole, roleConfig, rolesOf, type BusinessId, type ContactRole } from "@/lib/business";

const SCOPE_KEY = "dashboard-scope";
const AI_KEY = "dashboard-ai";

/** Business from ?b= (shareable demo links), else the last one used. */
function savedScope(): { business: BusinessId; role: ContactRole } {
  try {
    const url = new URLSearchParams(window.location.search);
    const saved = JSON.parse(localStorage.getItem(SCOPE_KEY) ?? "{}");
    const business = isBusinessId(url.get("b")) ? (url.get("b") as BusinessId) : isBusinessId(saved.business) ? saved.business : DEFAULT_BUSINESS;
    const r = url.get("r") ?? saved.role;
    return { business, role: isContactRole(r) && rolesOf(business).includes(r) ? r : "supplier" };
  } catch {
    return { business: DEFAULT_BUSINESS, role: "supplier" };
  }
}

export default function Home() {
  const [orders, setOrders] = useState<OrderWithSupplier[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [day, setDay] = useState<DayStats | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [resetProtected, setResetProtected] = useState(false);
  const [highlight, setHighlight] = useState<Set<number>>(new Set());
  const [batch, setBatch] = useState<{ id: string; language: Language } | null>(null);
  const [announcement, setAnnouncement] = useState<{ id: string; text: string } | null>(null);
  const [scope, setScope] = useState<{ business: BusinessId; role: ContactRole } | null>(null);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [query, setQuery] = useState("");
  // "AI off": Gemini and Sarvam are skipped for this browser's commands and calls,
  // so anyone can see the rule-based fallback and browser speech take over.
  const [aiOn, setAiOn] = useState(true);
  const toggleAi = () =>
    setAiOn((on) => {
      try {
        localStorage.setItem(AI_KEY, on ? "off" : "on");
      } catch {}
      return !on;
    });

  useEffect(() => {
    // The URL and localStorage only exist after mount (the page is prerendered).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScope(savedScope());
    try {
      setAiOn(localStorage.getItem(AI_KEY) !== "off");
    } catch {}
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        setProviders(d.providers);
        setResetProtected(Boolean(d.resetProtected));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!scope) return;
    try {
      localStorage.setItem(SCOPE_KEY, JSON.stringify(scope));
    } catch {}
    let alive = true;
    const load = () =>
      fetch(`/api/orders?business=${scope.business}&role=${scope.role}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          // Ignore a slow answer for a tab we already left.
          if (!alive || data.business !== scope.business || data.role !== scope.role) return;
          setOrders(data.orders);
          setSummary(data.summary);
        })
        .catch(() => {});
    const loadDay = () =>
      fetch(`/api/stats?business=${scope.business}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d: DayStats) => alive && setDay(d))
        .catch(() => {});
    load();
    loadDay();
    const t = setInterval(() => {
      load();
      loadDay();
    }, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [scope]);

  const business = BUSINESSES[scope?.business ?? DEFAULT_BUSINESS];
  const role = roleConfig(business.id, scope?.role ?? "supplier");
  const roles = rolesOf(business.id);

  const switchTo = useCallback((next: { business: BusinessId; role: ContactRole }, keepBatch = false) => {
    setScope((cur) => (cur && cur.business === next.business && cur.role === next.role ? cur : next));
    setOrders([]);
    setSummary(null);
    setDay(null);
    setFilter("all");
    setQuery("");
    setHighlight(new Set());
    if (!keepBatch) setBatch(null);
  }, []);
  const pickBusiness = (b: BusinessId) => b !== business.id && switchTo({ business: b, role: "supplier" });
  const pickRole = (r: ContactRole) => scope && r !== scope.role && switchTo({ business: business.id, role: r }, true);
  // The assistant routed a command to the other tab ("call the patients").
  const onRole = useCallback((r: ContactRole) => setScope((cur) => (cur ? { ...cur, role: r } : cur)), []);
  // "Open the clinic", "PO 4521 kholo".
  const router = useRouter();
  const onNavigate = useCallback(
    (to: { business?: BusinessId; role?: ContactRole; orderId?: number }) => {
      if (to.orderId) return router.push(`/orders/${to.orderId}`);
      if (to.business) switchTo({ business: to.business, role: to.role ?? "supplier" }, to.business === scope?.business);
    },
    [router, scope?.business, switchTo],
  );

  // Counts per chip reflect the search, so you can see where matches are.
  const searched = useMemo(() => orders.filter((o) => matchesQuery(o, query)), [orders, query]);
  const counts = useMemo(
    () => Object.fromEntries(FILTER_CHIPS.map((c) => [c.id, searched.filter((o) => matchesFilter(o, c.id)).length])),
    [searched],
  );
  const [sort, setSort] = useState<"impact" | "due">("impact");
  const shown = useMemo(() => {
    const list = searched.filter((o) => matchesFilter(o, filter));
    // Orders arrive sorted by due date; "impact" puts the biggest cost of a delay first.
    return sort === "impact" ? [...list].sort((a, b) => b.impact.atStake - a.impact.atStake) : list;
  }, [searched, filter, sort]);
  const worst = useMemo(() => orders.reduce<(typeof orders)[number] | null>((w, o) => (o.impact.atStake > (w?.impact.atStake ?? 0) ? o : w), null), [orders]);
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
            <Link href="/supplier" className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-white/60 hover:text-white md:block">Live phone</Link>
            <ProviderChip providers={providers} aiOn={aiOn} onToggle={toggleAi} />
          </nav>
        </div>
      </div>

      {!aiOn && (
        <div className="bg-peach px-4 py-2 text-center text-sm font-medium text-ink">
          ⚙️ <b>AI off</b>: Gemini and Sarvam are skipped. Rules understand your commands and score the calls, and the browser does the speech.{" "}
          <button onClick={toggleAi} className="font-bold underline">Turn AI back on</button>
        </div>
      )}

      <header className="relative bg-night text-white lg:rounded-b-[3rem]">
        <div className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block lg:rounded-b-[3rem]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(3,79,70,0.9),transparent_60%)]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pb-4 pt-3 lg:px-8 lg:pb-10 lg:pt-6">
          <BusinessSwitcher current={business.id} onPick={pickBusiness} />
          <div className="mt-4 hidden items-end justify-between gap-4 lg:mt-7 lg:flex">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">{business.name} · {business.desk}</p>
              <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.03em]">
                Good to see you. <span className="font-serif font-normal italic text-lav">{business.greeting}</span>
              </h1>
            </div>
            <Sticker tone="lime" rotate={3}>🎙️ try: “{role.example}”</Sticker>
          </div>
          <h1 className="mt-3 text-sm text-white/60 lg:hidden">{business.name} · {business.desk}</h1>

          {summary && (
            <div className="mt-3 grid grid-cols-4 gap-2 text-center lg:mt-8 lg:gap-4 lg:text-left">
              <Stat label="Open" value={summary.open} active={filter === "open"} onClick={() => pickStat("open")} />
              <Stat label="Due 7d" longLabel="Due in 7 days, unconfirmed" value={summary.dueThisWeekUnconfirmed} tone="amber" active={filter === "due7"} onClick={() => pickStat("due7")} />
              <Stat label={role.labels.en.delayed} value={summary.byStatus.delayed} tone="red" active={filter === "delayed"} onClick={() => pickStat("delayed")} />
              <Stat label="At risk" longLabel="At risk of missing due date" value={summary.atRisk} tone="red" active={filter === "at_risk"} onClick={() => pickStat("at_risk")} />
            </div>
          )}
          {day && <TodayStrip day={day} example={role.example} />}
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8 lg:px-8 lg:pt-6">
        <div className="min-w-0">
          {batch && <CallBoard key={batch.id} batchId={batch.id} language={batch.language} onDone={onBatchDone} />}

          <section className="px-4 pt-4 lg:px-0 lg:pt-0">
            {roles.length > 1 && scope && (
              <div className="mb-4 inline-flex rounded-2xl border-2 border-ink bg-white p-1 shadow-[3px_3px_0_#1a1a1a]" role="tablist" aria-label="Who to call">
                {roles.map((r) => {
                  const cfg = roleConfig(business.id, r);
                  const on = r === scope.role;
                  return (
                    <button
                      key={r}
                      role="tab"
                      aria-selected={on}
                      onClick={() => pickRole(r)}
                      className={`flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition ${on ? "bg-ink text-cream" : "text-ink-2 hover:bg-cream-2"}`}
                    >
                      <span aria-hidden>{cfg.emoji}</span> {cfg.tab}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-mute">{role.items.many}</h2>
                <div className="flex rounded-full border border-line bg-white p-0.5 text-xs font-semibold" role="group" aria-label="Sort">
                  {(["impact", "due"] as const).map((k) => (
                    <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`rounded-full px-2.5 py-1 ${sort === k ? "bg-ink text-cream" : "text-mute hover:text-ink"}`}>
                      {k === "impact" ? "Biggest impact" : "Due date"}
                    </button>
                  ))}
                </div>
              </div>
              <span className="text-xs text-mute">
                {shown.length === orders.length ? `${orders.length} ${role.items.many}` : `${shown.length} of ${orders.length} ${role.items.many}`}
              </span>
            </div>
            {summary && summary.atStake > 0 && worst && (
              <button
                onClick={() => setHighlight(new Set([worst.id]))}
                className="mb-3 flex w-full items-start gap-3 rounded-2xl border-2 border-ink bg-peach px-4 py-3 text-left shadow-[4px_4px_0_#1a1a1a] transition hover:-translate-y-0.5"
              >
                <span className="text-2xl" aria-hidden>🔥</span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-bold leading-tight">
                    {formatStake(summary.atStake, role.impact.unit)} at stake{role.impact.kind === "booking" ? " in unconfirmed bookings" : " if these stay late"}
                  </span>
                  <span className="block text-sm text-ink-2">
                    Biggest: {worst.poNumber} · {worst.supplier.name}: {worst.impact.headline}
                  </span>
                </span>
              </button>
            )}
            <OrderToolbar query={query} onQuery={setQuery} filter={filter} onFilter={setFilter} counts={counts} labels={role.labels.en} />
            {shown.length > 0 ? (
              <OrderList key={`${business.id}|${role.variant}|${filter}|${query}|${sort}`} orders={shown} highlight={highlight} role={role} />
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-line bg-white px-6 py-12 text-center">
                <p className="text-3xl" aria-hidden>🔍</p>
                <p className="mt-2 font-display text-lg font-bold">{orders.length ? "Nothing matches" : "Loading…"}</p>
                {orders.length > 0 && <p className="mt-1 text-sm text-mute">Try another word or clear the filters.</p>}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <VoiceAssistant sarvam={Boolean(providers?.sarvam) && aiOn} ai={aiOn} business={business.id} role={scope?.role ?? "supplier"} onRole={onRole} onNavigate={onNavigate} onHighlight={onHighlight} onCallsQueued={onCallsQueued} announcement={announcement} />
        </aside>
      </div>

      {/* After a reset, start the open tab over: fresh orders, no batch on the board. */}
      <ResetDemo protectedReset={resetProtected} onDone={() => scope && switchTo({ ...scope })} />
    </main>
  );
}

/** What the assistant did today: the time it gave back. */
function TodayStrip({ day, example }: { day: DayStats; example: string }) {
  const pill = "flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-3 py-1.5";
  if (day.calls === 0) {
    return <p className="mt-3 text-xs text-white/50 lg:mt-5 lg:text-sm">🤖 No calls yet today. Try “{example}”.</p>;
  }
  return (
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 text-xs text-white/80 lg:mx-0 lg:mt-5 lg:flex-wrap lg:px-0 lg:text-sm">
      <span className={`${pill} border-lime/40 bg-lime/15 font-semibold text-lime`} title={TIME_SAVED_ASSUMPTION}>
        ⏱ ~{formatDuration(day.minutesSaved)} saved today
      </span>
      <span className={pill} title={day.languages.map((l) => LANGUAGE_NAMES[l]).join(", ")}>
        🤖 {day.calls} call{day.calls === 1 ? "" : "s"}
        {day.languages.length > 1 && ` in ${day.languages.length} languages`}
      </span>
      {day.delaysCaught > 0 && <span className={pill}>🚨 {day.delaysCaught} delay{day.delaysCaught === 1 ? "" : "s"} caught early</span>}
      {day.callBacks > 0 && <span className={`${pill} border-pink/40 text-pink`}>📞 {day.callBacks} need{day.callBacks === 1 ? "s" : ""} a call back</span>}
    </div>
  );
}

function BusinessSwitcher({ current, onPick }: { current: BusinessId; onPick: (b: BusinessId) => void }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Switch business">
      {BUSINESS_IDS.map((id) => {
        const b = BUSINESSES[id];
        const on = id === current;
        return (
          <button
            key={id}
            onClick={() => onPick(id)}
            aria-pressed={on}
            className={`flex shrink-0 items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left transition lg:px-4 ${
              on ? "border-ink bg-cream text-ink shadow-[3px_3px_0_#c9f26b]" : "border-white/15 bg-white/5 text-white hover:border-white/40"
            }`}
          >
            <span className="text-xl" aria-hidden>{b.emoji}</span>
            <span>
              <span className="block whitespace-nowrap text-sm font-bold leading-tight">{b.name}</span>
              <span className={`block whitespace-nowrap text-[11px] ${on ? "text-ink-2" : "text-white/50"}`}>{b.kind}</span>
            </span>
          </button>
        );
      })}
    </div>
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

function ProviderChip({ providers, aiOn, onToggle }: { providers: ProviderStatus | null; aiOn: boolean; onToggle: () => void }) {
  if (!providers) return null;
  const hasKeys = Boolean(providers.llm) || providers.sarvam;
  const line = (name: string, on: boolean) => `${name}: ${on ? "connected" : "key not set"}`;
  const title = [line(`AI (${providers.llm ?? "Gemini/Claude"})`, Boolean(providers.llm)), line("Sarvam", providers.sarvam), line("Twilio", providers.twilioVoice)].join("\n");
  // No keys at all: the app already runs on rules, nothing to switch.
  if (!hasKeys) {
    return (
      <span title={title} className="rounded-full bg-peach/20 px-2.5 py-1 text-xs font-medium text-peach">
        <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-peach align-middle" />
        Demo mode · no keys
      </span>
    );
  }
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={aiOn}
      title={`${title}\n\nClick to switch AI ${aiOn ? "off" : "on"} and see the fallback.`}
      className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold transition ${aiOn ? "bg-mint/15 text-mint hover:bg-mint/25" : "bg-peach text-ink hover:bg-peach/80"}`}
    >
      <span className={`relative inline-block h-3.5 w-6 rounded-full transition ${aiOn ? "bg-mint" : "bg-ink/30"}`}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${aiOn ? "left-3" : "left-0.5"}`} />
      </span>
      {aiOn ? "AI on" : "AI off"}
    </button>
  );
}
