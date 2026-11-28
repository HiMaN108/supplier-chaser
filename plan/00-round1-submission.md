# Round 1 submission (reference — what we promised the judges)

> Round 2 must deliver a WORKING prototype that matches these promises.
> Anything below marked ✅ is a "promise" we should visibly demo.

## Idea (summary)
**Supplier Chaser** — an AI that phones suppliers so small Indian manufacturers don't have to.

- **Problem:** purchase teams at MSME manufacturers spend hours daily calling suppliers ("Has my order been dispatched?"). Answers live in calls/WhatsApp, not records. Delays found only when the line stops.
- **Who:** purchase execs/owners — auto-components (Pune, Chennai), garments (Tiruppur), fasteners (Ludhiana), pharma packaging (Gujarat). Suppliers speak Hindi/Tamil/Gujarati/Punjabi, don't use portals.
- **Flow promised:**
  1. ✅ Buyer speaks one instruction ("Call all suppliers due this week who aren't confirmed…")
  2. ✅ Reads open orders (Excel / Tally / Zoho → for prototype: Excel/CSV upload + seed data)
  3. ✅ Calls each supplier **in their language**, introduces itself as buyer's assistant
  4. ✅ Asks: received PO? dispatch date? shortage?
  5. ✅ Handles "short on steel, 24th" → asks about partial dispatch
  6. ✅ WhatsApp confirmation to supplier (written record)
  7. ✅ Updates order sheet + spoken summary to buyer ("38 confirmed, 4 late, 2 unreachable")
- **Why voice:** suppliers answer phones, ignore portals. Buyer: one sentence replaces an hour of dialling. Bonus: supplier reliability score over time.

## Prompt (build spec we wrote)
- Mobile-first web app, React + Tailwind.
- **Screens:** Home (big mic, language chip Auto/Hindi/Tamil/Gujarati/Punjabi/English, summary card) · Orders (PO list, colour status: Confirmed blue, Dispatched green, Delayed red, Unclear amber, No answer grey) · Order detail (contact, language, call timeline, transcript original + English, extracted dispatch date).
- **Voice flow:** Hinglish command → live transcript → plan read-back ("5 suppliers, 7 orders… Shall I start?") → "Haan, shuru karo" / "Ruko" → per-supplier call (Dialling → Talking → Done) → extraction (status, date, qty, reason) → spoken summary → follow-ups ("Kaunse orders risk mein hain?", "Sharma ko dobara call karo", "Delay wale WhatsApp pe bhej do").
- **Error handling promised:**
  - Low confidence (<70%) → "Sorry, didn't catch that"; 2nd failure → editable best-guess box
  - Code-mixed speech accepted, reply in user's main language, never ask to switch
  - Numbers/dates read back ("PO 4521, correct?"); "agle somvaar", "kal-parson" → calendar dates (show both)
  - Ambiguous names ("Sharma" ×2) → buttons
  - Vague supplier ("dekhte hain", "jaldi") → one clarifying Q → else Unclear + save quote + schedule follow-up
  - No answer → retry 2× at 30 min → No answer + ready WhatsApp msg
  - Supplier wants a human → end politely, create "Call back needed" task
- **Seed data:** 10 suppliers (Pune, Chennai, Tiruppur, Ludhiana, Ahmedabad), 15 POs; scripted replies in Hindi/Tamil/Gujarati incl. one vague, one no-answer, one delay. Devanagari + Tamil script support.

## Impact (summary)
- Target: 10k factories in 3 yrs → 15–20k purchase staff save 1–2 hrs/day.
- Pilot metrics: −60% follow-up time · ≥80% calls end with clear status · −30% stoppages · ≥70% weekly retention at 3 months.
- **Main risk:** supplier trust / vague answers misread as confirmed. Mitigation: introduce as buyer's assistant, read back dates/qty, flag low-confidence instead of guessing. Track success rate by language/region.
