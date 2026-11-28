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
  // Devanagari
  "रविवार": 0, "सोमवार": 1, "मंगलवार": 2, "बुधवार": 3, "गुरुवार": 4, "शुक्रवार": 5, "शनिवार": 6,
};

// \b only knows ASCII, so Indic words need Unicode-aware boundaries
// (otherwise "कल" would match inside "निकल").
const word = (alts: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${alts})(?![\\p{L}\\p{M}])`, "u");

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, das: 10,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "दस": 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10,
};

/**
 * Turn relative phrases ("kal", "parson", "agle somvaar", "3 din mein") into an
 * ISO date. Returns null if nothing recognisable is found. The LLM handles the
 * long tail; this is the deterministic fallback used in demo mode and to
 * double-check LLM output.
 */
export function resolveRelativeDate(text: string, today: string = todayISO()): string | null {
  const t = text.toLowerCase();

  if (word("aaj|today|आज|ಇಂದು|இன்று|આજે|আজ").test(t)) return today;
  if (word("parson|parso|parshu|day after tomorrow|परसों|परसो|நாளை மறுநாள்|পরশু").test(t)) return addDays(today, 2);
  if (word("kal|tomorrow|naale|कल|நாளை|કાલે|কাল").test(t)) return addDays(today, 1);

  const inDays = t.match(/(\d+)\s*(din|days?|दिन|நாள்|দিন)/u);
  if (inDays) return addDays(today, Number(inDays[1]));
  const inWordDays = t.match(new RegExp(`(?<![\\p{L}\\p{M}])(${Object.keys(NUMBER_WORDS).join("|")})\\s*(din|days?|दिन|দিন)`, "u"));
  if (inWordDays) return addDays(today, NUMBER_WORDS[inWordDays[1]]);

  if (word("agle hafte|next week|अगले हफ्ते|अगले हफ़्ते").test(t)) return addDays(today, 7);

  for (const [name, dow] of Object.entries(WEEKDAYS)) {
    if (t.includes(name)) {
      const cur = new Date(`${today}T00:00:00Z`).getUTCDay();
      let delta = (dow - cur + 7) % 7;
      if (delta === 0 || word("agle|next|अगले").test(t)) delta = delta === 0 ? 7 : delta;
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
