"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import type { Call, Order, Supplier, Task } from "@/lib/db/schema";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";
import { BUSINESSES, roleConfig } from "@/lib/business";
import type { PromiseView } from "@/lib/promise-rules";
import { TIER_LABEL, type Trust } from "@/lib/trust-rules";
import { TIER_STYLE } from "./TrustPill";
import { formatStake, type Impact } from "@/lib/impact";

type Detail = { order: Order; supplier: Supplier; calls: Call[]; tasks: Task[]; promises: PromiseView[]; trust: Trust | null; impact: Impact };

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function fmtTime(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
}

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? setData(await r.json()) : setError("Order not found")))
      .catch(() => setError("Could not load order"));
  }, [id]);

  if (error) return <p className="p-6 text-center text-ink-2">{error}</p>;
  if (!data) return <p className="p-6 text-center text-mute">Loading…</p>;
  const { order: o, supplier: s, calls, tasks, promises, trust, impact } = data;
  const role = roleConfig(s.business, s.role);
  const [dueWord, promisedWord] = role.dateColumn.split(" → ");
  const label = (st: Order["status"]) => role.labels.en[st];

  return (
    <main className="min-h-dvh pb-12">
      <header className="bg-night text-white lg:rounded-b-[3rem]">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-4 lg:px-8 lg:pb-6 lg:pt-6">
          <Link href={`/dashboard?b=${s.business}&r=${s.role}`} className="text-sm text-white/70 hover:text-white">← {BUSINESSES[s.business].emoji} {BUSINESSES[s.business].name} · {role.tab}</Link>
          <div className="mt-2 flex items-start justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight lg:text-4xl">{o.poNumber}</h1>
              <p className="text-white/70">{o.item} · {o.quantity.toLocaleString("en-IN")} {o.unit}</p>
            </div>
            <StatusBadge status={o.status} label={label(o.status)} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm lg:max-w-md">
            <div className="rounded-lg bg-white/5 px-3 py-2"><p className="text-xs text-mute">{dueWord}</p>{fmtDate(o.dueDate)}</div>
            <div className="rounded-lg bg-white/5 px-3 py-2"><p className="text-xs text-mute">{promisedWord}</p>{fmtDate(o.promisedDate)}</div>
          </div>
          {o.delayReason && <p className="mt-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200 lg:max-w-md">⚠️ {o.delayReason}</p>}
          {o.feeds && <ImpactBox impact={impact} feeds={o.feeds} />}
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-4 px-4 pt-4 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0 lg:px-8 lg:pt-8">
      <section className="space-y-4 lg:sticky lg:top-6">
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-line">
          <p className="font-semibold">{s.name}</p>
          <p className="text-sm text-ink-2">{s.contactPerson} · {s.city}</p>
          <p className="text-sm text-ink-2">
            <a href={`tel:${s.phone}`} className="text-blue-700 underline">{s.phone}</a> · speaks {LANGUAGE_NAMES[s.language]}
          </p>
          {trust && <TrustCard trust={trust} />}
        </div>

        {promises.length > 0 && <PromiseTimeline promises={promises} supplier={s.role === "supplier"} />}

        {tasks.filter((t) => !t.done).length > 0 && (
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-mute">To do</h2>
            <ul className="space-y-2">
              {tasks.filter((t) => !t.done).map((t) => (
                <li key={t.id} className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
                  {t.type === "call_back" ? "📞 " : "🔁 "}{t.note}
                  {t.dueAt && <span className="block text-xs text-amber-700">{fmtTime(t.dueAt.length > 10 ? t.dueAt : `${t.dueAt}T10:00:00`)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

      </section>

      <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-mute">Call history</h2>
          {calls.length === 0 && <p className="text-sm text-mute">No calls yet. Ask the assistant to call {s.contactPerson.split(" ")[0]}.</p>}
          <ol className="space-y-3">
            {calls.map((c) => (
              <li key={c.id} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-line">
                <div className="flex items-center justify-between text-xs text-mute">
                  <span>{fmtTime(c.startedAt)} · {c.mode === "real" ? "Live call" : "Simulated call"}</span>
                  {c.extracted && <StatusBadge status={c.extracted.status} label={label(c.extracted.status)} />}
                </div>
                {c.state === "no_answer" && <p className="mt-2 text-sm text-mute">Rang out, no answer.</p>}
                <ul className="mt-2 space-y-1.5">
                  {c.transcript.map((t, i) => (
                    <li key={i} className="text-sm">
                      <span className={`mr-1 text-[10px] font-bold uppercase ${t.speaker === "agent" ? "text-cobalt" : "text-forest"}`}>
                        {t.speaker === "agent" ? "AI" : role.contact.en}
                      </span>
                      {t.text}
                      {t.textEn && t.textEn !== t.text && <span className="block text-xs text-mute">{t.textEn}</span>}
                    </li>
                  ))}
                </ul>
                {c.extracted && (
                  <p className="mt-2 rounded-lg bg-cream-2 px-2.5 py-1.5 text-xs text-ink-2">
                    Extracted: {label(c.extracted.status)}
                    {c.extracted.reason && ` · ${c.extracted.reason}`}
                    {c.extracted.promisedDate && ` · ${fmtDate(c.extracted.promisedDate)}`}
                    {c.extracted.quantityReady && ` · ${c.extracted.quantityReady} early`}
                    {` · confidence ${Math.round(c.extracted.confidence * 100)}%`}
                  </p>
                )}
              </li>
            ))}
          </ol>
      </section>
      </div>
    </main>
  );
}

const PROMISE_STYLE: Record<PromiseView["status"], { label: string; icon: string; className: string }> = {
  open: { label: "Open", icon: "⏳", className: "bg-blue-50 text-blue-700 ring-blue-200" },
  kept: { label: "Kept", icon: "✓", className: "bg-green-50 text-green-700 ring-green-200" },
  broken: { label: "Broken", icon: "✗", className: "bg-red-50 text-red-700 ring-red-200" },
  replaced: { label: "Changed", icon: "↻", className: "bg-cream-2 text-ink-2 ring-line" },
};

/** Every date they committed to, and what became of it. The assistant reads this before calling. */
function PromiseTimeline({ promises, supplier }: { promises: PromiseView[]; supplier: boolean }) {
  const broken = promises.filter((p) => p.status === "broken").length;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-mute">{supplier ? "Promise history" : "Booking history"}</h2>
        {supplier && broken > 0 && <span className="text-xs font-semibold text-red-700">{broken} broken</span>}
      </div>
      <ol className="relative space-y-3 border-l-2 border-line pl-4">
        {[...promises].reverse().map((p) => {
          const st = PROMISE_STYLE[p.status];
          return (
            <li key={p.id} className="relative">
              <span className={`absolute -left-[1.4rem] top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ring-1 ${st.className}`} aria-hidden>
                {st.icon}
              </span>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{fmtDate(p.promisedDate)}</p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${st.className}`}>{st.label}</span>
              </div>
              <p className="text-xs text-mute">
                said on {fmtDate(p.madeAt)}
                {p.note && ` · ${p.note}`}
              </p>
              {p.quote && <p className="mt-0.5 text-xs italic text-ink-2">“{p.quote}”</p>}
            </li>
          );
        })}
      </ol>
      {supplier && broken > 0 && <p className="mt-2 rounded-lg bg-lav/50 px-3 py-2 text-xs text-ink-2">🧠 The assistant brings this up politely on the next call.</p>}
    </div>
  );
}

/** Score, tier and the evidence behind it. */
function TrustCard({ trust }: { trust: Trust }) {
  const st = TIER_STYLE[trust.tier];
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-mute">Trust score</p>
          <p className="font-display text-3xl font-bold leading-none">
            {trust.score}
            <span className="text-sm font-normal text-mute">/100</span>
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${st.pill}`}>{TIER_LABEL[trust.tier]}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
        <div className={`h-full ${st.bar}`} style={{ width: `${trust.score}%` }} />
      </div>
      <p className="mt-2 text-sm font-medium">{trust.label}</p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-cream-2 py-1.5"><dt className="text-mute">Kept</dt><dd className="font-bold">{trust.kept}</dd></div>
        <div className="rounded-lg bg-cream-2 py-1.5"><dt className="text-mute">Broken</dt><dd className="font-bold">{trust.broken}</dd></div>
        <div className="rounded-lg bg-cream-2 py-1.5"><dt className="text-mute">Answered</dt><dd className="font-bold">{trust.calls ? `${trust.answered}/${trust.calls}` : "–"}</dd></div>
      </dl>
      {trust.tier === "risky" && <p className="mt-2 text-xs text-ink-2">The assistant calls this supplier first and treats a “confirmed” as still at risk.</p>}
    </div>
  );
}

/** What this order feeds and what a delay would cost. */
function ImpactBox({ impact, feeds }: { impact: Impact; feeds: string }) {
  const bad = impact.level === "stops" || impact.level === "stopped";
  const tone = bad ? "border-red-400/60 bg-red-500/15" : impact.level === "tight" ? "border-amber-300/60 bg-amber-400/10" : "border-white/15 bg-white/5";
  return (
    <div className={`mt-2 rounded-xl border px-3 py-2.5 text-sm lg:max-w-md ${tone}`}>
      <p className="text-xs uppercase tracking-wide text-white/50">Feeds · {feeds}</p>
      {impact.atStake > 0 ? (
        <p className="mt-0.5 font-display text-xl font-bold text-white">
          {bad ? "🔥 " : ""}
          {formatStake(impact.atStake, impact.unit)} <span className="text-sm font-normal text-white/70">{impact.level === "open" ? "not confirmed yet" : "at stake"}</span>
        </p>
      ) : (
        <p className="mt-0.5 font-semibold text-white">{impact.level === "none" ? "Nothing at stake" : impact.headline}</p>
      )}
      {impact.why && <p className="mt-1 text-xs text-white/60">{impact.why}</p>}
    </div>
  );
}
