import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { Sticker } from "@/components/site/Sticker";

export const metadata: Metadata = {
  title: "Vision",
  description: "Why we’re building Supplier Chaser, who it helps, and what we want to achieve.",
};

const BELIEFS = [
  {
    t: "Voice first, because Bharat talks.",
    d: "Suppliers in Ludhiana or Tiruppur run their business on the phone. They won’t fill forms or log into portals, but they will always take a call. So the product has to talk, not ask people to type.",
    tone: "bg-lav",
  },
  {
    t: "Meet suppliers where they are.",
    d: "Their language, their phone, no app to install. The assistant introduces itself as the buyer’s assistant, speaks the supplier’s language, and is fine with Hinglish, Tanglish and everything in between.",
    tone: "bg-lime",
  },
  {
    t: "A wrong “confirmed” is worse than “unclear”.",
    d: "If the AI marks a vague “dekhte hain” as confirmed, the buyer stops chasing and the line stops later. So it reads dates back, flags low confidence, and keeps the supplier’s exact words as evidence.",
    tone: "bg-pink",
  },
  {
    t: "The buyer stays in control.",
    d: "Nothing is dialled until the buyer hears the plan and says haan. Anything the AI can’t handle, like a supplier who wants a person, becomes a clear task, not a silent failure.",
    tone: "bg-peach",
  },
];

const HELPS = [
  {
    who: "Purchase executive",
    emoji: "🧑‍💼",
    before: "Spends the morning dialling 30 suppliers, scribbling dates on paper, retelling the boss.",
    after: "Says one sentence, gets a summary in minutes, spends the time on the 3 orders that are actually in trouble.",
  },
  {
    who: "Supplier",
    emoji: "🏭",
    before: "Gets repeated calls from different people at the buyer, and disputes later about “what was promised”.",
    after: "One short call in their own language, then a WhatsApp confirmation of exactly what was agreed.",
  },
  {
    who: "Factory owner",
    emoji: "👩‍🏭",
    before: "Finds out about a delay when the line stops. No idea which suppliers are reliable.",
    after: "Sees delays days earlier, with reasons, and a reliability score built from every call.",
  },
];

const TARGETS = [
  ["−60%", "time spent on supplier follow-ups"],
  ["≥80%", "calls ending with a clear status"],
  ["−30%", "production stoppages from late parts"],
  ["≥70%", "weekly retention after 3 months"],
];

const ROADMAP = [
  {
    when: "Now",
    title: "Working prototype",
    tone: "bg-mint",
    items: [
      "Voice commands in Hindi, Tamil, Gujarati, Punjabi, Bengali, Marathi, English",
      "Plan read-back and confirm before any call",
      "Live AI voice call with a supplier on a real phone (browser line)",
      "Simulated calls for the rest of the batch, 3 at a time",
      "AI extraction of status, date, partial quantity and reason, with safety rules",
      "Spoken summary, follow-up tasks, supplier reliability score",
    ],
  },
  {
    when: "Next · pilot",
    title: "Real phone lines, real factories",
    tone: "bg-lav",
    items: [
      "Indian telephony (Exotel or Plivo) with a registered business number",
      "WhatsApp confirmations to suppliers after every call",
      "Excel / Tally / Zoho import of open purchase orders",
      "Pilot with 5 to 10 manufacturers in Pune and Ludhiana",
    ],
  },
  {
    when: "Later",
    title: "The supplier reliability network",
    tone: "bg-peach",
    items: [
      "Predict delays before they happen from call history",
      "More languages: Kannada, Telugu, Malayalam, Odia",
      "Chase invoices, quality issues and payments, not just dispatch",
      "Shared reliability signals across buyers (with consent)",
    ],
  },
];

const RISKS = [
  { r: "Suppliers may not trust an AI caller.", m: "It introduces itself as the buyer’s assistant, is short and polite, and hands over to a human the moment they ask." },
  { r: "Speech and meaning can be misheard.", m: "Dates and quantities are read back. Low-confidence answers become “unclear” with the original quote, never a guess." },
  { r: "Telecom rules in India (KYC, registered numbers).", m: "Use an Indian provider with a verified business number for production. The prototype uses a browser line meanwhile." },
  { r: "Cost per call and per AI request.", m: "Short calls, small fast models and a chain of backup models (with free tiers first) keep the cost per chase low. We will measure the real number in the pilot." },
];

export default function VisionPage() {
  return (
    <>
      <SiteNav />

      <header className="relative overflow-hidden rounded-b-[2.5rem] bg-night text-white lg:rounded-b-[4rem]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(3,79,70,0.85),transparent_60%),radial-gradient(ellipse_at_90%_80%,rgba(255,169,70,0.14),transparent_50%)]" />
        <div className="relative mx-auto max-w-5xl px-5 pb-20 pt-36 lg:px-8 lg:pb-28 lg:pt-44">
          <Sticker tone="pink" rotate={-3}>📖 our vision &amp; the why</Sticker>
          <h1 className="mt-7 font-display text-5xl font-bold leading-[1.03] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
            Every small factory deserves
            <span className="block font-serif font-normal italic tracking-normal text-lav">a purchase team that never sleeps.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-white/70">
            Big companies have supply-chain software and teams of planners. A 40-person factory in Pune has one purchase executive and a phone. We want to give that one person the reach of a whole team, using the thing every supplier already uses: their voice.
          </p>
        </div>
      </header>

      {/* ---------- Story ---------- */}
      <section className="mx-auto grid max-w-5xl gap-12 px-5 py-24 lg:grid-cols-[1fr_1.3fr] lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Why we started</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em]">
            It began with a <span className="font-serif font-normal italic">stopped line.</span>
          </h2>
        </div>
        <div className="space-y-5 text-lg leading-relaxed text-ink-2">
          <p>
            Ask anyone who works in purchase at a small manufacturer about their day and you hear the same story. The morning goes into calling suppliers: <i>“PO mila? Maal kab niklega?”</i> Some don’t pick up. Some say <i>“kal pakka”</i> and mean next week. The answers end up in a notebook or a WhatsApp chat, not in any system.
          </p>
          <p>
            Then one day the production line stops. A single bracket, from a single supplier, is three days late, and nobody knew because the call that would have caught it never happened, or the answer was too vague to notice.
          </p>
          <p className="rounded-2xl border-2 border-ink bg-lav p-5 text-ink shadow-[5px_5px_0_#1a1a1a]">
            <b>That’s the gap we’re closing.</b> Not with another dashboard suppliers will ignore, but with an assistant that makes the calls, in the supplier’s own language, and turns every “haan ji, Thursday tak” into a date the factory can plan around.
          </p>
        </div>
      </section>

      {/* ---------- Beliefs ---------- */}
      <section className="bg-cream-2 py-24">
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">What we believe</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            Four rules we <span className="font-serif font-normal italic">built around.</span>
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {BELIEFS.map((b, i) => (
              <article key={b.t} className={`rounded-3xl border-2 border-ink p-7 shadow-[6px_6px_0_#1a1a1a] ${b.tone}`}>
                <span className="font-display text-sm font-bold">0{i + 1}</span>
                <h3 className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight">{b.t}</h3>
                <p className="mt-3 leading-relaxed text-ink-2">{b.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it helps ---------- */}
      <section className="mx-auto max-w-6xl px-5 py-24 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">How it helps</p>
        <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
          Before vs. <span className="font-serif font-normal italic">after.</span>
        </h2>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {HELPS.map((h) => (
            <article key={h.who} className="flex flex-col overflow-hidden rounded-3xl border-2 border-ink bg-white shadow-[6px_6px_0_#1a1a1a]">
              <div className="flex items-center gap-3 border-b-2 border-ink px-6 py-4">
                <span className="text-3xl" aria-hidden>{h.emoji}</span>
                <h3 className="font-display text-xl font-bold">{h.who}</h3>
              </div>
              <div className="px-6 py-5">
                <p className="text-xs font-bold uppercase tracking-widest text-red-600">Before</p>
                <p className="mt-1.5 leading-relaxed text-ink-2">{h.before}</p>
              </div>
              <div className="mt-auto bg-lime px-6 py-5">
                <p className="text-xs font-bold uppercase tracking-widest text-forest">After</p>
                <p className="mt-1.5 leading-relaxed">{h.after}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- What we want to achieve ---------- */}
      <section className="bg-night py-24 text-white">
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">What we’re aiming for</p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            10,000 factories in 3 years. <span className="font-serif font-normal italic text-lav">1–2 hours back, every day.</span>
          </h2>
          <p className="mt-5 max-w-2xl text-lg text-white/60">
            Our 3-year goal: 15,000 to 20,000 purchase staff each saving one to two hours a day. For the first pilot, these are the numbers we’ll hold ourselves to:
          </p>
          <dl className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TARGETS.map(([v, l]) => (
              <div key={l} className="rounded-3xl border border-white/10 bg-white/5 p-6">
                <dd className="font-display text-5xl font-bold tracking-[-0.04em] text-mint">{v}</dd>
                <dt className="mt-2 text-white/70">{l}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-white/40">These are pilot targets, not results yet.</p>
        </div>
      </section>

      {/* ---------- Roadmap ---------- */}
      <section className="mx-auto max-w-6xl px-5 py-24 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Roadmap</p>
        <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
          From prototype <span className="font-serif font-normal italic">to network.</span>
        </h2>
        <ol className="mt-12 grid gap-6 lg:grid-cols-3">
          {ROADMAP.map((r) => (
            <li key={r.when} className="rounded-3xl border-2 border-ink bg-white p-7 shadow-[6px_6px_0_#1a1a1a]">
              <span className={`inline-block rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold ${r.tone}`}>{r.when}</span>
              <h3 className="mt-4 font-display text-2xl font-bold tracking-tight">{r.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {r.items.map((it) => (
                  <li key={it} className="flex gap-2.5 text-[15px] leading-snug text-ink-2">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ink" aria-hidden />
                    {it}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Risks ---------- */}
      <section className="bg-cream-2 py-24">
        <div className="mx-auto max-w-5xl px-5 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Being honest</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            What could go wrong, <span className="font-serif font-normal italic">and our plan.</span>
          </h2>
          <div className="mt-10 divide-y-2 divide-ink overflow-hidden rounded-3xl border-2 border-ink bg-white">
            {RISKS.map((x) => (
              <div key={x.r} className="grid gap-2 p-6 md:grid-cols-[1fr_1.4fr] md:gap-8">
                <p className="font-display text-lg font-bold">{x.r}</p>
                <p className="leading-relaxed text-ink-2">{x.m}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Team ---------- */}
      <section className="mx-auto max-w-5xl px-5 py-24 text-center lg:px-8">
        <Sticker tone="lime" rotate={-2}>team class a ✌️</Sticker>
        <h2 className="mt-6 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
          Two builders, <span className="font-serif font-normal italic">a lot of mineral water,</span> and one stubborn problem.
        </h2>
        <div className="mx-auto mt-10 grid max-w-2xl gap-5 sm:grid-cols-2">
          {[
            ["Esha Kar", "Builder", "bg-pink"],
            ["Himanshu Maurya", "Builder", "bg-lav"],
          ].map(([n, r, t]) => (
            <div key={n} className={`rounded-3xl border-2 border-ink p-6 shadow-[5px_5px_0_#1a1a1a] ${t}`}>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-cream font-display text-2xl font-bold">
                {n.split(" ").map((p) => p[0]).join("")}
              </div>
              <p className="mt-4 font-display text-xl font-bold">{n}</p>
              <p className="text-ink-2">{r}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className="inline-flex h-14 items-center rounded-xl bg-cobalt px-7 font-semibold text-white transition hover:bg-cobalt-2">
            See it working →
          </Link>
          <a href="https://github.com/eshakar/supplier-chaser" target="_blank" rel="noreferrer" className="inline-flex h-14 items-center rounded-xl border-2 border-ink px-7 font-semibold transition hover:bg-white">
            Code on GitHub ↗
          </a>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
