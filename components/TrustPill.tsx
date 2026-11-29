import { TIER_LABEL, type Trust } from "@/lib/trust-rules";

export const TIER_STYLE: Record<Trust["tier"], { pill: string; bar: string; dot: string }> = {
  reliable: { pill: "bg-green-50 text-green-800 ring-green-300", bar: "bg-green-500", dot: "bg-green-500" },
  watch: { pill: "bg-amber-50 text-amber-800 ring-amber-300", bar: "bg-amber-500", dot: "bg-amber-500" },
  risky: { pill: "bg-red-50 text-red-700 ring-red-300", bar: "bg-red-500", dot: "bg-red-500" },
};

/** "62 · Watch" with the reason on hover. */
export function TrustPill({ trust, compact = false }: { trust: Pick<Trust, "score" | "tier" | "label">; compact?: boolean }) {
  const s = TIER_STYLE[trust.tier];
  return (
    <span
      title={`Trust ${trust.score}/100: ${TIER_LABEL[trust.tier]}, ${trust.label}`}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${s.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {trust.score}
      {!compact && <span className="font-semibold">· {TIER_LABEL[trust.tier]}</span>}
    </span>
  );
}
