import Link from "next/link";
import { Marquee } from "@/components/site/Marquee";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { Sticker } from "@/components/site/Sticker";

const STEPS = [
  {
    n: "01",
    title: "Say it once",
    body: "“Is hafte ke unconfirmed orders ke suppliers ko call karo.” Hinglish, Tamil, whatever you speak. Tap the mic and talk like you would to a colleague.",
    tone: "bg-lav",
    emoji: "🎙️",
  },
  {
    n: "02",
    title: "It reads the plan back",
    body: "“5 suppliers, 7 orders. Shuru karun?” Nothing is dialled until you say haan. You stay the boss.",
    tone: "bg-lime",
    emoji: "📋",
  },
  {
    n: "03",
    title: "It calls everyone, in their language",
    body: "Three calls at a time. It asks if the PO is dispatched, pushes for a real date, asks about partial quantity, and reads the date back.",
    tone: "bg-pink",
    emoji: "📞",
  },
  {
    n: "04",
    title: "You get the tea, not the noise",
    body: "“2 dispatched, 3 confirmed, Sharma is 2 days late because steel came late.” Orders update themselves. Unclear answers get a follow-up.",
    tone: "bg-peach",
    emoji: "🫖",
  },
];

const FEATURES = [
  { t: "Code-mixed is the default", d: "“Kal tak 300 piece bhej denge, baaki Thursday” is understood, with dates turned into real calendar days.", e: "🗣️" },
  { t: "“Dekhte hain” ≠ confirmed", d: "Vague answers get one clarifying question, then go down as Unclear with the quote saved. A wrong “confirmed” is worse than none.", e: "🧐" },
  { t: "Reads it back", d: "Dates and quantities are repeated to the supplier before the call ends. No silent assumptions.", e: "🔁" },
  { t: "Knows when to step aside", d: "Supplier wants a human? It ends politely and drops a “call back” task on your list.", e: "🙋" },
  { t: "No answer? Handled.", d: "Retries in 30 minutes and keeps a WhatsApp message ready, so nothing slips through.", e: "⏰" },
  { t: "Reliability score", d: "Every call nudges a supplier’s score, so you can see who actually keeps promised dates.", e: "📈" },
];

const WHO = ["Auto components · Pune", "Tiffin kitchens · Pune", "Castings · Chennai", "Clinics & pharmacies · Kolkata", "Garments · Tiruppur", "Fasteners · Ludhiana", "Pharma packaging · Ahmedabad", "Iron works · Howrah"];

const VERTICALS = [
  {
    id: "auto",
    emoji: "🏭",
    title: "Factory purchase desk",
    calls: "suppliers",
    ai: "PO 4521 ka maal dispatch hua?",
    reply: "Steel late aaya, 300 piece parson bhej dunga.",
    result: "→ Delayed, 300 pcs early, reason noted. Owner hears it in the summary.",
    tone: "bg-lav",
  },
  {
    id: "tiffin",
    emoji: "🍱",
    title: "Tiffin service",
    calls: "vendors and customers",
    ai: "Kal ke 2 veg tiffin confirm kar doon?",
    reply: "Haan, bas ek mein kam teekha.",
    result: "→ Confirmed with a kitchen note. Gas and sabzi vendors chased before 6 am.",
    tone: "bg-peach",
  },
  {
    id: "clinic",
    emoji: "🏥",
    title: "Clinic & pharmacy",
    calls: "distributors and patients",
    ai: "Kal 11:30 ka appointment hai, aa payenge?",
    reply: "Us din nahi, Shukravar ko aa sakta hoon.",
    result: "→ Rescheduled. A patient who mentions chest pain gets a human call back, at once.",
    tone: "bg-mint",
  },
] as const;

export default function Landing() {
  return (
    <>
      <SiteNav />

      {/* ---------- Hero ---------- */}
      <header className="relative overflow-hidden rounded-b-[2.5rem] bg-night text-white lg:rounded-b-[4rem]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,rgba(3,79,70,0.9),transparent_60%),radial-gradient(ellipse_at_10%_90%,rgba(201,166,242,0.18),transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:22px_22px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-32 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pb-28 lg:pt-40">
          <div>
            <Sticker tone="lime" rotate={-4}>🇮🇳 Build for Bharat<span className="hidden sm:inline"> · Livelihoods &amp; small business</span></Sticker>
            <h1 className="mt-7 font-display text-5xl font-bold leading-[1.02] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
              Suppliers don’t check portals.
              <span className="block font-serif font-normal italic tracking-normal text-lav">They pick up the phone.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Supplier Chaser is an AI that <b className="text-white">calls your suppliers in their language</b>, asks if your PO is dispatched, and tells you what’s late. One sentence from you replaces an hour of dialling.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/dashboard" className="inline-flex h-14 items-center gap-2 rounded-xl bg-cobalt px-7 font-semibold text-white transition hover:bg-cobalt-2">
                Try the live demo <span aria-hidden>→</span>
              </Link>
              <Link href="/vision" className="inline-flex h-14 items-center rounded-xl border border-white/25 px-7 font-semibold text-white transition hover:bg-white/10">
                Why we built it
              </Link>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
              {[
                ["7", "languages"],
                ["3", "calls at once"],
                ["1", "sentence from you"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-3xl font-bold">{v}</dd>
                  <dd className="text-sm text-white/50">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroPhone />
        </div>
      </header>

      <Marquee className="mt-12 -rotate-1" />

      {/* ---------- Problem ---------- */}
      <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">The problem</p>
        <h2 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl">
          The most annoying job in a factory is <span className="font-serif font-normal italic">“Bhaiya, maal nikla kya?”</span>
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          <ProblemCard big="Hours" small="every day" body="Purchase teams at small manufacturers spend a big part of the day phoning suppliers one by one, just to ask about dispatch." tone="bg-white" />
          <ProblemCard big="0" small="records" body="The answers live in phone calls and WhatsApp chats. Nothing reaches the order sheet, so nobody else knows." tone="bg-lav" />
          <ProblemCard big="Too late" small="to fix" body="A delay is discovered when the production line stops waiting for one missing part. By then it’s expensive." tone="bg-peach" />
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="scroll-mt-10 bg-cream-2 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">How it works</p>
              <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
                Four steps. <span className="font-serif font-normal italic">Zero</span> dialling.
              </h2>
            </div>
            <Sticker tone="pink" rotate={3}>✨ voice-first, not voice-also</Sticker>
          </div>
          <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li
                key={s.n}
                className={`relative rounded-3xl border-2 border-ink p-6 shadow-[6px_6px_0_#1a1a1a] transition duration-300 hover:-translate-y-1 hover:shadow-[8px_10px_0_#1a1a1a] ${s.tone}`}
                style={{ rotate: `${[-1, 1, -0.5, 1.2][i]}deg` }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold">{s.n}</span>
                  <span className="text-3xl" aria-hidden>{s.emoji}</span>
                </div>
                <h3 className="mt-8 font-display text-2xl font-bold leading-tight tracking-tight">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- A real call ---------- */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Not a script</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            A real conversation, <span className="font-serif font-normal italic">in real Hindi.</span>
          </h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-2">
            This call happened live on a phone. The supplier said the steel came late. The assistant pushed for a date, caught the partial shipment, read it all back, and marked the order <b>Delayed</b>, with the reason.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Sticker tone="mint" rotate={-2}>📅 Thu, 3 Dec</Sticker>
            <Sticker tone="lime" rotate={2}>📦 300 pcs early</Sticker>
            <Sticker tone="peach" rotate={-1}>⚠️ steel came late</Sticker>
          </div>
          <Link href="/supplier" className="mt-10 inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-6 font-semibold text-cream transition hover:bg-ink-2">
            Turn your phone into a supplier →
          </Link>
        </div>
        <Transcript />
      </section>

      {/* ---------- Features ---------- */}
      <section className="bg-night py-24 text-white">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">Built for how Bharat actually talks</p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            Polite. Patient. <span className="font-serif font-normal italic text-lav">Hard to fool.</span>
          </h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.t} className="bg-night p-7 transition hover:bg-forest/40">
                <span className="text-3xl" aria-hidden>{f.e}</span>
                <h3 className="mt-5 font-display text-xl font-bold">{f.t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/60">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Many businesses ---------- */}
      <section className="mx-auto max-w-7xl px-5 pt-24 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Not just factories</p>
        <h2 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
          One voice agent. <span className="font-serif font-normal italic">Every small business.</span>
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-ink-2">
          Any business that runs on “ek baar phone karke pooch lo” can hand those calls over. The demo runs three of them, each calling suppliers on one side and customers on the other.
        </p>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {VERTICALS.map((v) => (
            <Link
              key={v.id}
              href={`/dashboard?b=${v.id}`}
              className={`group flex flex-col rounded-3xl border-2 border-ink p-6 shadow-[6px_6px_0_#1a1a1a] transition hover:-translate-y-1 hover:shadow-[8px_10px_0_#1a1a1a] ${v.tone}`}
            >
              <span className="text-4xl" aria-hidden>{v.emoji}</span>
              <h3 className="mt-4 font-display text-2xl font-bold tracking-tight">{v.title}</h3>
              <p className="mt-1 text-sm font-semibold text-ink-2">Calls {v.calls}</p>
              <div className="mt-5 space-y-2 text-sm">
                <p className="rounded-2xl rounded-bl-sm border-2 border-ink bg-white px-3 py-2">🤖 {v.ai}</p>
                <p className="ml-6 rounded-2xl rounded-br-sm border-2 border-ink bg-night px-3 py-2 text-white">{v.reply}</p>
              </div>
              <p className="mt-5 text-sm text-ink-2">{v.result}</p>
              <span className="mt-auto pt-5 text-sm font-bold group-hover:underline">Open this business →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Who ---------- */}
      <section className="mx-auto max-w-7xl px-5 py-24 text-center lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">Made for</p>
        <h2 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
          The 63 million MSMEs <span className="font-serif font-normal italic">that keep India running.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-2">
          Starting with factory purchase desks, tiffin kitchens and neighbourhood clinics, whose suppliers, customers and patients speak Hindi, Tamil, Gujarati, Punjabi, Marathi or Bengali and will never log into a portal.
        </p>
        <ul className="mt-10 flex flex-wrap justify-center gap-3">
          {WHO.map((w, i) => (
            <li key={w} className="rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-semibold" style={{ rotate: `${(i % 2 ? 1 : -1) * 1.5}deg` }}>
              {w}
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-5 pb-24 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] border-2 border-ink bg-lav px-6 py-16 text-center shadow-[8px_8px_0_#1a1a1a] sm:px-12">
          <Sticker tone="peach" rotate={8} float className="absolute right-6 top-6 hidden sm:inline-flex">no more “call back later” 🙅</Sticker>
          <Sticker tone="mint" rotate={-6} float className="absolute bottom-6 left-6 hidden sm:inline-flex">haan, shuru karo ✅</Sticker>
          <h2 className="font-display text-4xl font-bold tracking-[-0.03em] sm:text-6xl">
            Stop chasing.
            <span className="block font-serif font-normal italic">Start building.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-ink-2">Open the demo, tap the mic, and say “chase all orders due this week”.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="inline-flex h-14 items-center rounded-xl bg-cobalt px-7 font-semibold text-white transition hover:bg-cobalt-2">
              Open the app →
            </Link>
            <Link href="/vision" className="inline-flex h-14 items-center rounded-xl border-2 border-ink bg-cream px-7 font-semibold transition hover:bg-white">
              Read the vision
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

function ProblemCard({ big, small, body, tone }: { big: string; small: string; body: string; tone: string }) {
  return (
    <div className={`rounded-3xl border-2 border-ink p-7 shadow-[5px_5px_0_#1a1a1a] ${tone}`}>
      <p className="font-display text-5xl font-bold tracking-[-0.04em]">
        {big} <span className="font-serif text-2xl font-normal italic tracking-normal text-ink-2">{small}</span>
      </p>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-2">{body}</p>
    </div>
  );
}

/** Phone mock with an incoming-call card and a live transcript, purely visual. */
function HeroPhone() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <Sticker tone="pink" rotate={-8} float className="absolute -left-6 top-16 z-10 hidden sm:inline-flex">
        नमस्ते 👋
      </Sticker>
      <Sticker tone="mint" rotate={7} float className="absolute -right-4 top-1/2 z-10 hidden sm:inline-flex">
        ✅ read-back done
      </Sticker>
      <Sticker tone="peach" rotate={-4} float className="absolute -bottom-4 left-8 z-10 hidden sm:inline-flex">
        📦 300 pcs early
      </Sticker>

      <div className="rounded-[2.75rem] border-[10px] border-ink bg-ink shadow-2xl shadow-black/50">
        <div className="overflow-hidden rounded-[2rem] bg-[#121c19] p-4">
          <div className="mx-auto mb-4 h-1.5 w-20 rounded-full bg-white/15" />
          <div className="rounded-2xl bg-white/5 p-4 text-center">
            <p className="text-xs uppercase tracking-widest text-white/40">On call · 00:42</p>
            <p className="mt-1 font-display text-lg font-bold">Sharma Industries</p>
            <div className="mt-3 flex h-8 items-center justify-center gap-1" aria-hidden>
              {Array.from({ length: 18 }).map((_, i) => (
                <span key={i} className="h-full w-1 origin-center animate-wave rounded-full bg-lav" style={{ animationDelay: `${(i % 6) * 0.1}s` }} />
              ))}
            </div>
          </div>
          <ul className="mt-4 space-y-2.5 text-[13px] leading-snug">
            <li className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2">क्या माल dispatch हो गया है?</li>
            <li className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-mint px-3 py-2 text-ink">स्टील लेट आया है, थोड़ा टाइम लगेगा</li>
            <li className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2">किस तारीख तक पक्का dispatch हो जाएगा?</li>
            <li className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-mint px-3 py-2 text-ink">गुरुवार तक, 300 पीस परसों भेज देंगे</li>
          </ul>
          <div className="mt-5 flex justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-lg" aria-hidden>✕</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const CALL = [
  ["ai", "नमस्ते, मैं ABC Auto Parts की असिस्टेंट बोल रही हूँ। PO 4521 के बारे में। क्या माल dispatch हो गया है?", "Hello, I’m ABC Auto Parts’ assistant, about PO 4521. Has it been dispatched?"],
  ["sup", "देखिए स्टील थोड़ा लेट आया है, थोड़ा टाइम लगेगा", "The steel came a bit late, it’ll take some time."],
  ["ai", "अच्छा, स्टील लेट आया है। तो फिर किस तारीख तक पक्का dispatch हो जाएगा?", "Okay. By which date will it definitely be dispatched?"],
  ["sup", "शायद गुरुवार तक हो जाएगा, तीन सौ पीस परसों भेज सकते हैं", "Probably by Thursday. We can send 300 pieces the day after tomorrow."],
  ["ai", "तो गुरुवार, 3 दिसंबर को पूरा माल और परसों 300 पीस, यही ना?", "So the full order Thursday 3 Dec and 300 pieces day after tomorrow, right?"],
  ["sup", "हाँ जी सही है", "Yes, that’s right."],
] as const;

function Transcript() {
  return (
    <div className="rounded-3xl border-2 border-ink bg-white p-5 shadow-[8px_8px_0_#1a1a1a] sm:p-7">
      <div className="mb-5 flex items-center justify-between">
        <p className="font-display font-bold">Sharma Industries · PO-4521</p>
        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-red-300">Delayed</span>
      </div>
      <ol className="space-y-3">
        {CALL.map(([who, text, en], i) => (
          <li key={i} className={`flex ${who === "sup" ? "justify-end" : ""}`}>
            <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 ${who === "ai" ? "rounded-tl-sm bg-cream-2" : "rounded-tr-sm bg-lav"}`}>
              <p className="text-[15px] leading-snug">{text}</p>
              <p className="mt-1 text-xs text-mute">{en}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
