import { formatStake, type Impact } from "@/lib/impact";

/** Compact "what a delay costs" for a list row. Shows nothing when nothing is at stake. */
export function ImpactTag({ impact, className = "" }: { impact: Impact; className?: string }) {
  if (impact.level === "none" || impact.level === "safe") {
    return impact.level === "safe" ? <p className={`text-xs text-mute ${className}`}>{impact.headline}</p> : null;
  }
  if (impact.level === "tight") return <p className={`text-xs font-semibold text-amber-700 ${className}`}>⏱ {impact.headline}</p>;
  // "Line 2 · brake assembly stops 30 Nov · ₹6 lakh at stake" → the part before the amount.
  const what = impact.headline.split(" · ").slice(0, -1).join(" · ") || impact.headline;
  const strong = impact.level === "stopped" || impact.level === "stops";
  return (
    <div className={className}>
      <p className={`text-sm font-bold tabular-nums ${strong ? "text-red-600" : "text-ink"}`}>
        {strong ? "🔥 " : ""}
        {formatStake(impact.atStake, impact.unit)}
      </p>
      <p className="text-xs leading-snug text-mute">{what}</p>
    </div>
  );
}
