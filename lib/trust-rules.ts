// Supplier trust score: pure rules, client-safe.
//
// Evidence beats reputation: the seeded reliability (what the buyer already
// believes) counts as a few imaginary past promises and calls, so a new
// supplier starts there and real history quickly takes over.

export type TrustTier = "reliable" | "watch" | "risky";

export type Trust = {
  score: number; // 0-100
  tier: TrustTier;
  label: string; // "usually ~3 days late"
  kept: number;
  broken: number;
  calls: number;
  answered: number;
  avgSlipDays: number | null;
};

export type TrustInput = {
  prior: number; // 0-1, the seeded reliability
  kept: number;
  broken: number;
  open: number; // promises not yet due
  slipDays: number[]; // how late each broken promise ran
  calls: number;
  answered: number;
};

const PRIOR_PROMISES = 3; // the prior is worth this many promises
const PRIOR_CALLS = 2;
const PRIOR_ANSWER_RATE = 0.9;

export function computeTrust(i: TrustInput): Trust {
  const keepRate = (i.kept + i.prior * PRIOR_PROMISES) / (i.kept + i.broken + PRIOR_PROMISES);
  const answerRate = (i.answered + PRIOR_ANSWER_RATE * PRIOR_CALLS) / (i.calls + PRIOR_CALLS);
  const score = Math.round(100 * (0.75 * keepRate + 0.25 * answerRate));
  const tier: TrustTier = score >= 80 ? "reliable" : score >= 60 ? "watch" : "risky";
  const avgSlipDays = i.slipDays.length ? Math.round(i.slipDays.reduce((a, b) => a + b, 0) / i.slipDays.length) : null;

  let label: string;
  if (i.calls >= 2 && i.answered / i.calls < 0.6) label = "often doesn’t pick up";
  else if (i.broken > 0 && avgSlipDays) label = `usually ~${avgSlipDays} day${avgSlipDays === 1 ? "" : "s"} late`;
  else if (i.broken > 0) label = `broke ${i.broken} promise${i.broken === 1 ? "" : "s"}`;
  else if (i.kept > 0) label = "keeps promised dates";
  else if (i.open > 0) label = "no broken promises yet";
  else label = "no promise history yet";

  return { score, tier, label, kept: i.kept, broken: i.broken, calls: i.calls, answered: i.answered, avgSlipDays };
}

export const TIER_LABEL: Record<TrustTier, string> = { reliable: "Reliable", watch: "Watch", risky: "Risky" };
