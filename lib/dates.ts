// Date helpers. All business dates are ISO "yyyy-mm-dd" in Indian time (IST).

const IST_OFFSET_MIN = 330;

export function todayISO(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  return ist.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round(
    (new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86_400_000,
  );
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const WEEKDAYS: Record<string, number> = {
  // Hindi / Hinglish
  ravivar: 0, somvar: 1, somvaar: 1, mangalvar: 2, mangalvaar: 2, budhvar: 3, budhvaar: 3,
  guruvar: 4, guruvaar: 4, shukravar: 5, shukravaar: 5, shanivar: 6, shanivaar: 6,
  // English
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

/**
 * Turn relative phrases ("kal", "parson", "agle somvaar", "3 din mein") into an
 * ISO date. Returns null if nothing recognisable is found. The LLM handles the
 * long tail; this is the deterministic fallback used in demo mode and to
 * double-check LLM output.
 */
export function resolveRelativeDate(text: string, today: string = todayISO()): string | null {
  const t = text.toLowerCase();

  if (/\b(aaj|today|ಇಂದು|இன்று|આજે)\b/.test(t)) return today;
  if (/\b(parson|parso|day after tomorrow|நாளை மறுநாள்)\b/.test(t)) return addDays(today, 2);
  if (/\b(kal|tomorrow|naale|நாளை|કાલે)\b/.test(t)) return addDays(today, 1);

  const inDays = t.match(/(\d+)\s*(din|days?|दिन|நாள்)/);
  if (inDays) return addDays(today, Number(inDays[1]));

  if (/\b(agle hafte|next week|अगले हफ्ते)\b/.test(t)) return addDays(today, 7);

  for (const [word, dow] of Object.entries(WEEKDAYS)) {
    if (t.includes(word)) {
      const cur = new Date(`${today}T00:00:00Z`).getUTCDay();
      let delta = (dow - cur + 7) % 7;
      if (delta === 0 || /\b(agle|next)\b/.test(t)) delta = delta === 0 ? 7 : delta;
      return addDays(today, delta);
    }
  }

  const dayOfMonth = t.match(/\b(\d{1,2})\s*(tarikh|तारीख|th|st|nd|rd)\b/);
  if (dayOfMonth) {
    const day = Number(dayOfMonth[1]);
    const [y, m, d] = today.split("-").map(Number);
    const monthOffset = day < d ? 1 : 0;
    const target = new Date(Date.UTC(y, m - 1 + monthOffset, day));
    return target.toISOString().slice(0, 10);
  }

  return null;
}
