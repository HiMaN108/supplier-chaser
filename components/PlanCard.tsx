import type { Plan } from "@/lib/assistant";
import type { RoleConfig } from "@/lib/business";
import { LANGUAGE_NAMES } from "@/lib/voice/languages";
import { TrustPill } from "./TrustPill";
import { formatStake } from "@/lib/impact";

export function PlanCard({ plan, role, onStart, onCancel, busy }: { plan: Plan; role: RoleConfig; onStart: () => void; onCancel: () => void; busy: boolean }) {
  const n = plan.suppliers.length;
  const stake = plan.suppliers.reduce((sum, s) => sum + s.atStake, 0);
  return (
    <div className="rounded-3xl border-2 border-ink bg-night p-4 text-white shadow-[5px_5px_0_#1a1a1a]">
      <p className="text-xs uppercase tracking-wide text-mute">Call plan · {plan.filterLabel}</p>
      <p className="mt-1 text-lg font-bold">
        {n} {(n === 1 ? role.contact.en : role.contacts.en).toLowerCase()} · {plan.orderCount} {plan.orderCount === 1 ? role.items.one : role.items.many}
        {plan.reportBy && <span className="font-normal text-white/70"> · summary by {plan.reportBy}</span>}
      </p>
      {stake > 0 && <p className="mt-1 text-sm font-semibold text-peach">🔥 {formatStake(stake, role.impact.unit)} at stake. Biggest first.</p>}
      {stake === 0 && plan.suppliers.some((s) => s.trust?.tier === "risky") && <p className="mt-1 text-xs text-peach">Riskiest suppliers are called first.</p>}
      <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto text-sm">
        {plan.suppliers.map((s) => (
          <li key={s.supplierId} className="flex justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              {s.trust && <TrustPill trust={s.trust} compact />}
              <span className="truncate">
                {s.name} <span className="text-mute">· {s.city}</span>
              </span>
            </span>
            <span className="shrink-0 text-white/70">
              {s.orders.map((o) => o.poNumber).join(", ")} · {LANGUAGE_NAMES[s.language]}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={onCancel} disabled={busy} className="h-12 rounded-xl bg-white/10 font-semibold active:scale-95 disabled:opacity-50">
          Cancel · रुको
        </button>
        <button onClick={onStart} disabled={busy} className="h-12 rounded-xl bg-cobalt font-semibold active:scale-95 disabled:opacity-50">
          Start · शुरू करो
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-mute">Or just say “haan, shuru karo” / “ruko”</p>
    </div>
  );
}
