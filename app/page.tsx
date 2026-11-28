"use client";

import { useCallback, useEffect, useState } from "react";
import { CallBoard } from "@/components/CallBoard";
import { OrderList } from "@/components/OrderList";
import { VoiceAssistant } from "@/components/VoiceAssistant";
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

  const onHighlight = useCallback((ids: number[]) => setHighlight(new Set(ids)), []);
  const onCallsQueued = useCallback((id: string, language: Language) => setBatch({ id, language }), []);
  const onBatchDone = useCallback((text: string) => setAnnouncement({ id: `${Date.now()}`, text }), []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col pb-72">
      <header className="sticky top-0 z-10 bg-slate-900 px-4 pb-4 pt-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Supplier Chaser</h1>
            <p className="text-sm text-slate-300">ABC Auto Parts · Purchase desk</p>
          </div>
          <ProviderChip providers={providers} />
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

      {batch && <CallBoard key={batch.id} batchId={batch.id} language={batch.language} onDone={onBatchDone} />}

      <section className="px-4 pt-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Open purchase orders</h2>
        <OrderList orders={orders} highlight={highlight} />
      </section>

      <VoiceAssistant sarvam={Boolean(providers?.sarvam)} onHighlight={onHighlight} onCallsQueued={onCallsQueued} announcement={announcement} />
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

function ProviderChip({ providers }: { providers: ProviderStatus | null }) {
  if (!providers) return null;
  const live = Boolean(providers.llm) || providers.sarvam || providers.twilioVoice;
  const line = (name: string, on: boolean) => `${name}: ${on ? "connected" : "key not set"}`;
  return (
    <span
      title={[line(`AI (${providers.llm ?? "Gemini/Claude"})`, Boolean(providers.llm)), line("Sarvam", providers.sarvam), line("Twilio", providers.twilioVoice)].join("\n")}
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${live ? "bg-green-500/20 text-green-300" : "bg-amber-500/20 text-amber-200"}`}
    >
      {live ? "Live mode" : "Demo mode"}
    </span>
  );
}
