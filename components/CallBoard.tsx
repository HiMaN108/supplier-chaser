"use client";

import { useEffect, useRef, useState } from "react";
import type { BatchCall } from "@/lib/calls/summary";
import type { Language } from "@/lib/db/schema";
import { CallCard } from "./CallCard";

const FINISHED = new Set(["done", "no_answer", "failed"]);

/** Live view of one call batch. Polls until every call is finished, then reports the summary. */
export function CallBoard({
  batchId,
  language,
  onDone,
}: {
  batchId: string;
  language: Language;
  onDone: (summary: string) => void;
}) {
  const [calls, setCalls] = useState<BatchCall[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const reported = useRef(false);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const data = (await fetch(`/api/calls?batchId=${batchId}`, { cache: "no-store" }).then((r) => r.json())) as { calls: BatchCall[] };
        if (!alive) return;
        setCalls(data.calls);
        const allDone = data.calls.length > 0 && data.calls.every((c) => FINISHED.has(c.state) && (c.extracted || c.state === "failed"));
        if (allDone && !reported.current) {
          reported.current = true;
          const s = (await fetch(`/api/calls/summary?batchId=${batchId}&lang=${language}`).then((r) => r.json())) as { say: string };
          if (!alive) return;
          setSummary(s.say);
          onDone(s.say);
          return; // stop polling
        }
      } catch {}
      if (alive) timer = setTimeout(tick, 1000);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [batchId, language, onDone]);

  const finished = calls.filter((c) => FINISHED.has(c.state)).length;

  return (
    <section className="px-4 pt-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Supplier calls</h2>
        <span className="text-sm text-slate-500">
          {finished}/{calls.length} done
        </span>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-orange-500 transition-all" style={{ width: `${calls.length ? (finished / calls.length) * 100 : 0}%` }} />
      </div>
      {summary && <p className="mb-3 rounded-xl bg-slate-900 px-3 py-2.5 text-sm text-white">{summary}</p>}
      <ul className="space-y-2">
        {calls.map((c) => (
          <CallCard key={c.id} call={c} />
        ))}
      </ul>
    </section>
  );
}
