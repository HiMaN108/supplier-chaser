"use client";

import { useEffect, useRef, useState } from "react";
import type { BatchCall } from "@/lib/calls/summary";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";
import { playTranscript } from "@/lib/voice/playback";
import { StatusBadge } from "./StatusBadge";

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

const STATE_LABEL: Record<string, string> = {
  queued: "Waiting",
  dialling: "Dialling",
  talking: "Talking",
  done: "Done",
  no_answer: "No answer",
  failed: "Failed",
};

export function CallCard({ call }: { call: BatchCall }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const stopRef = useRef<(() => void) | null>(null);
  const live = call.state === "dialling" || call.state === "talking";
  const turns = open ? call.transcript : call.transcript.slice(-2);
  const e = call.extracted;

  useEffect(() => () => stopRef.current?.(), []);

  const togglePlay = () => {
    if (stopRef.current) {
      stopRef.current();
      stopRef.current = null;
      return;
    }
    setOpen(true);
    stopRef.current = playTranscript(call.transcript, call.supplier.language, (i) => {
      setPlaying(i);
      if (i === -1) stopRef.current = null;
    });
  };

  return (
    <li className={`rounded-xl bg-white p-3 shadow-sm ring-1 ${live ? "ring-orange-300" : "ring-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">
            {call.supplier.name}
            {call.mode === "real" && <span className="ml-1.5 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-700">REAL CALL</span>}
          </p>
          <p className="text-xs text-slate-500">
            {call.poNumbers.join(", ")} · {call.supplier.city} · {LANGUAGE_NAMES[call.supplier.language]}
          </p>
        </div>
        {e ? (
          <StatusBadge status={e.status} />
        ) : (
          <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${live ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"}`}>
            {live && <span className="h-2 w-2 animate-pulse rounded-full bg-orange-500" />}
            {STATE_LABEL[call.state] ?? call.state}
            {call.state === "dialling" && <span className="animate-pulse">…</span>}
          </span>
        )}
      </div>

      {turns.length > 0 && (
        <ul className="mt-2 space-y-1.5 border-l-2 border-slate-100 pl-2.5">
          {turns.map((t, i) => {
            const idx = open ? i : call.transcript.length - turns.length + i;
            return (
              <li key={idx} className={`text-sm ${playing === idx ? "rounded bg-yellow-50" : ""}`}>
                <span className={`mr-1 text-[10px] font-bold uppercase ${t.speaker === "agent" ? "text-orange-600" : "text-blue-600"}`}>
                  {t.speaker === "agent" ? "AI" : "Supplier"}
                </span>
                <span className="text-slate-800">{t.text}</span>
                {t.textEn && t.textEn !== t.text && <span className="block text-xs text-slate-400">{t.textEn}</span>}
              </li>
            );
          })}
        </ul>
      )}

      {e && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
          {formatDate(e.promisedDate) && <span>📅 {formatDate(e.promisedDate)}</span>}
          {e.quantityReady && <span>📦 {e.quantityReady} ready early</span>}
          {e.reason && <span>⚠️ {e.reason}</span>}
          {e.needsHuman && <span className="font-semibold text-red-600">📞 Wants a person</span>}
          {e.status !== "no_answer" && <span className="ml-auto">confidence {Math.round(e.confidence * 100)}%</span>}
        </div>
      )}

      {call.transcript.length > 0 && !live && (
        <div className="mt-2 flex gap-2 text-xs">
          <button onClick={togglePlay} className="rounded-full bg-slate-900 px-3 py-1 font-semibold text-white">
            {playing >= 0 ? "■ Stop" : "▶ Listen"}
          </button>
          {call.transcript.length > 2 && (
            <button onClick={() => setOpen((v) => !v)} className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              {open ? "Less" : `Full transcript (${call.transcript.length})`}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
