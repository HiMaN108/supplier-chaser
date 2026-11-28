import type { Plan } from "@/lib/assistant";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";

export function PlanCard({ plan, onStart, onCancel, busy }: { plan: Plan; onStart: () => void; onCancel: () => void; busy: boolean }) {
  return (
    <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-lg">
      <p className="text-xs uppercase tracking-wide text-slate-400">Call plan · {plan.filterLabel}</p>
      <p className="mt-1 text-lg font-bold">
        {plan.suppliers.length} supplier{plan.suppliers.length === 1 ? "" : "s"} · {plan.orderCount} order{plan.orderCount === 1 ? "" : "s"}
        {plan.reportBy && <span className="font-normal text-slate-300"> · summary by {plan.reportBy}</span>}
      </p>
      <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto text-sm">
        {plan.suppliers.map((s) => (
          <li key={s.supplierId} className="flex justify-between gap-2">
            <span className="truncate">
              {s.name} <span className="text-slate-400">· {s.city}</span>
            </span>
            <span className="shrink-0 text-slate-300">
              {s.orders.map((o) => o.poNumber).join(", ")} · {LANGUAGE_NAMES[s.language]}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={onCancel} disabled={busy} className="h-12 rounded-xl bg-slate-700 font-semibold active:scale-95 disabled:opacity-50">
          Cancel · रुको
        </button>
        <button onClick={onStart} disabled={busy} className="h-12 rounded-xl bg-orange-500 font-semibold active:scale-95 disabled:opacity-50">
          Start · शुरू करो
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-slate-400">Or just say “haan, shuru karo” / “ruko”</p>
    </div>
  );
}
