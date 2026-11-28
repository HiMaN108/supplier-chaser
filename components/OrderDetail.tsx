"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import type { Call, Order, Supplier, Task } from "@/lib/db/schema";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";

type Detail = { order: Order; supplier: Supplier; calls: Call[]; tasks: Task[] };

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

  if (error) return <p className="p-6 text-center text-slate-600">{error}</p>;
  if (!data) return <p className="p-6 text-center text-slate-400">Loading…</p>;
  const { order: o, supplier: s, calls, tasks } = data;
  const reliability = Math.round(s.reliabilityScore * 100);

  return (
    <main className="mx-auto min-h-dvh max-w-md pb-12">
      <header className="bg-slate-900 px-4 pb-4 pt-4 text-white">
        <Link href="/" className="text-sm text-slate-300">← Orders</Link>
        <div className="mt-2 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">{o.poNumber}</h1>
            <p className="text-slate-300">{o.item} · {o.quantity.toLocaleString("en-IN")} {o.unit}</p>
          </div>
          <StatusBadge status={o.status} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-slate-800 px-3 py-2"><p className="text-xs text-slate-400">Due</p>{fmtDate(o.dueDate)}</div>
          <div className="rounded-lg bg-slate-800 px-3 py-2"><p className="text-xs text-slate-400">Promised</p>{fmtDate(o.promisedDate)}</div>
        </div>
        {o.delayReason && <p className="mt-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200">⚠️ {o.delayReason}</p>}
      </header>

      <section className="space-y-4 px-4 pt-4">
        <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
          <p className="font-semibold">{s.name}</p>
          <p className="text-sm text-slate-600">{s.contactPerson} · {s.city}</p>
          <p className="text-sm text-slate-600">
            <a href={`tel:${s.phone}`} className="text-blue-700 underline">{s.phone}</a> · speaks {LANGUAGE_NAMES[s.language]}
          </p>
          <div className="mt-2">
            <div className="flex justify-between text-xs text-slate-500"><span>Keeps promised dates</span><span>{reliability}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className={`h-full ${reliability >= 80 ? "bg-green-500" : reliability >= 65 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${reliability}%` }} />
            </div>
          </div>
        </div>

        {tasks.filter((t) => !t.done).length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">To do</h2>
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

        <div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Call history</h2>
          {calls.length === 0 && <p className="text-sm text-slate-500">No calls yet. Ask the assistant to chase this order.</p>}
          <ol className="space-y-3">
            {calls.map((c) => (
              <li key={c.id} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{fmtTime(c.startedAt)} · {c.mode === "real" ? "Phone call" : "Simulated call"}</span>
                  {c.extracted && <StatusBadge status={c.extracted.status} />}
                </div>
                {c.state === "no_answer" && <p className="mt-2 text-sm text-slate-500">Rang out, no answer.</p>}
                <ul className="mt-2 space-y-1.5">
                  {c.transcript.map((t, i) => (
                    <li key={i} className="text-sm">
                      <span className={`mr-1 text-[10px] font-bold uppercase ${t.speaker === "agent" ? "text-orange-600" : "text-blue-600"}`}>
                        {t.speaker === "agent" ? "AI" : "Supplier"}
                      </span>
                      {t.text}
                      {t.textEn && t.textEn !== t.text && <span className="block text-xs text-slate-400">{t.textEn}</span>}
                    </li>
                  ))}
                </ul>
                {c.extracted && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    Extracted: {c.extracted.status}
                    {c.extracted.promisedDate && ` · ${fmtDate(c.extracted.promisedDate)}`}
                    {c.extracted.quantityReady && ` · ${c.extracted.quantityReady} early`}
                    {` · confidence ${Math.round(c.extracted.confidence * 100)}%`}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
