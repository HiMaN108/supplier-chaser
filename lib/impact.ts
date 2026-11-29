import type { Order } from "./db/schema";
import type { ImpactConfig } from "./business";
import type { Trust } from "./trust-rules";
import { addDays, diffDays, formatDate, todayISO } from "./dates";

// What a late order actually costs. Pure and client-safe.
//
// Supplies: stock runs out on (today + stockDays). If the goods arrive after
// that, whatever the order feeds stops: a production line, 220 meals, the
// patients on that medicine. A risky supplier's date is pushed back by how
// late they usually run, because that is what will probably happen.
// Bookings (tiffin customers, patients): the value not yet confirmed.

export type ImpactLevel = "stopped" | "stops" | "tight" | "safe" | "open" | "none";

export type Impact = {
  level: ImpactLevel;
  atStake: number; // in the role's unit; 0 when nothing is at risk
  unit: ImpactConfig["unit"];
  runsOut: string | null; // when stock runs out
  expected: string | null; // when we expect it to arrive
  shortDays: number;
  /** One line for the list: "Line 2 stops 29 Nov · ₹3.6 lakh at stake". */
  headline: string;
  /** Why we think so, for the order page. */
  why: string | null;
};

type ImpactOrder = Pick<Order, "status" | "dueDate" | "promisedDate" | "feeds" | "stockDays" | "impactPerDay">;

const NONE: Omit<Impact, "unit"> = { level: "none", atStake: 0, runsOut: null, expected: null, shortDays: 0, headline: "", why: null };

export function formatStake(value: number, unit: ImpactConfig["unit"]): string {
  if (unit === "meals") return `${value.toLocaleString("en-IN")} meal${value === 1 ? "" : "s"}`;
  if (unit === "patients") return `${value.toLocaleString("en-IN")} patient${value === 1 ? "" : "s"}`;
  if (value >= 100_000) return `₹${Number((value / 100_000).toFixed(1))} lakh`;
  return `₹${value.toLocaleString("en-IN")}`;
}

export function computeImpact(o: ImpactOrder, cfg: ImpactConfig, trust?: Pick<Trust, "tier" | "avgSlipDays"> | null, today = todayISO()): Impact {
  const base = { ...NONE, unit: cfg.unit };
  if (o.status === "dispatched" || o.impactPerDay == null) return base;

  if (cfg.kind === "booking") {
    const open = o.status === "pending" || o.status === "unclear" || o.status === "no_answer";
    if (!open || diffDays(o.dueDate, today) > 2 || diffDays(o.dueDate, today) < 0) return base;
    return { ...base, level: "open", atStake: o.impactPerDay, headline: `${formatStake(o.impactPerDay, cfg.unit)} unconfirmed for ${formatDate(o.dueDate)}`, why: null };
  }

  const runsOut = addDays(today, o.stockDays ?? 0);
  // When will it really arrive? A firm date if we have one, the due date if nobody has
  // answered yet, and a few days later than that if the answer was vague.
  let expected = o.promisedDate && (o.status === "confirmed" || o.status === "delayed") ? o.promisedDate : o.dueDate;
  let why = o.promisedDate && (o.status === "confirmed" || o.status === "delayed") ? `promised ${formatDate(o.promisedDate)}` : `due ${formatDate(o.dueDate)}, not confirmed`;
  if (o.status === "unclear" || o.status === "no_answer") {
    expected = addDays(o.dueDate, 3);
    why = `no firm date; assuming ${formatDate(expected)}`;
  }
  if (trust?.tier === "risky") {
    // Their usual slip, capped: a fresh date often already includes part of the delay.
    const slip = Math.min(3, trust.avgSlipDays ?? 2);
    expected = addDays(expected, slip);
    why = `${why}, +${slip} day${slip === 1 ? "" : "s"} because this supplier usually runs late`;
  }
  if (expected < today) expected = today;

  const shortDays = Math.max(0, diffDays(expected, runsOut));
  const feeds = o.feeds ?? "Stock";
  if (shortDays > 0) {
    const atStake = cfg.perDay ? shortDays * o.impactPerDay : o.impactPerDay;
    const level: ImpactLevel = runsOut <= today ? "stopped" : "stops";
    const when = level === "stopped" ? (cfg.verb === "stops" ? "stopped" : "already out") : `${cfg.verb} ${formatDate(runsOut)}`;
    return {
      ...base,
      level,
      atStake,
      runsOut,
      expected,
      shortDays,
      headline: `${feeds} ${when} · ${formatStake(atStake, cfg.unit)} at stake`,
      why: `Stock lasts till ${formatDate(runsOut)}; expected ${formatDate(expected)} (${why}). ${shortDays} day${shortDays === 1 ? "" : "s"} short${cfg.perDay ? ` × ${formatStake(o.impactPerDay, cfg.unit)} a day` : ""}.`,
    };
  }
  const margin = diffDays(runsOut, expected);
  return {
    ...base,
    level: margin <= 1 ? "tight" : "safe",
    runsOut,
    expected,
    headline: margin <= 1 ? `${feeds}: arrives just in time` : `Stock lasts till ${formatDate(runsOut)}`,
    why: `Stock lasts till ${formatDate(runsOut)}; expected ${formatDate(expected)} (${why}).`,
  };
}
