# Supplier Chaser

**A voice-first assistant that phones suppliers for small Indian manufacturers, so purchase teams stop spending their mornings asking "Has my order been dispatched?"**

> **Build for Bharat · Round 2 submission** (Scaler × Wispr Flow) · Theme: *Livelihoods and small business* · Team **Class A**: Esha Kar (Team Lead) & Himanshu Maurya

| | |
|---|---|
| 🎬 **Demo video (2:54)** | <https://youtu.be/7Q1gH7WZqeY> |
| 🌐 **Live app** | <https://supplier-chaser-production.up.railway.app> (open the app at [`/dashboard`](https://supplier-chaser-production.up.railway.app/dashboard)) |
| 📄 **Pitch deck (PDF)** | [`docs/Supplier-Chaser-Pitch-Deck.pdf`](docs/Supplier-Chaser-Pitch-Deck.pdf) |
| 💻 **Code** | <https://github.com/eshakar/supplier-chaser> |
| 🐳 **Run it yourself** | `docker compose up`, then open <http://localhost:3000>. No API keys or `.env` needed. |

The buyer says one sentence, for example *"Is hafte due hone wale saare unconfirmed orders ke suppliers ko call karo"*. Supplier Chaser then:

1. calls each supplier **in their language** (Hindi, Punjabi, Tamil, Gujarati, Bengali, Marathi, English),
2. asks whether the PO was received, the dispatch date, and any shortage,
3. turns the free-form reply into a status, a promised date and a delay reason,
4. sends the supplier a WhatsApp confirmation,
5. updates the order list and gives the buyer a spoken summary: *"3 dispatched, 2 delayed, 1 unclear."*

## What the demo shows

1. The buyer says in Hindi: *"Jo pending aur delayed hain, unko phir se call lagaiye."*
2. The assistant reads back the plan (*"3 suppliers, 4 orders. Shuru karoon?"*) and starts only after the buyer says yes.
3. It calls the suppliers at once. In the live Hindi call the supplier says "10 more days"; the AI pushes back and gets half the order confirmed for 1 Dec, then sends a WhatsApp confirmation.
4. The buyer gets a summary: money still at stake, which supplier is late and why, and time saved.
5. The same agent works for a tiffin service and a clinic & pharmacy.

## Submission checklist

- [x] Public GitHub repo
- [x] `docker compose up` serves the app on port 3000
- [x] Starts with **no keys and no `.env`** (Demo mode; features that need a key show "key not set")
- [x] [`.env.example`](.env.example) lists every variable
- [x] Demo video on YouTube, under 3 minutes: <https://youtu.be/7Q1gH7WZqeY>
- [x] Pitch deck PDF: [`docs/Supplier-Chaser-Pitch-Deck.pdf`](docs/Supplier-Chaser-Pitch-Deck.pdf) (problem, users and market, dependencies with cost risks, launch plan)
- [x] Live link: <https://supplier-chaser-production.up.railway.app>

## Quick start

```bash
docker compose up --build
```

Open <http://localhost:3000>. The app starts with **no API keys**: you can browse the seed orders, trust scores and impact. The assistant and the calls are run by AI only, so without an AI key they say "AI key not set". Add `GEMINI_API_KEY` (and optionally `GROQ_API_KEY`, free) to use them.

| Page | What it is |
|---|---|
| `/` | Landing page: the problem, how it works, a real call |
| `/dashboard` | The app: voice assistant, orders, live supplier calls |
| `/supplier` | Turns a phone into a supplier's line for a live AI call (needs HTTPS, e.g. `cloudflared tunnel --url http://localhost:3000`) |
| `/vision` | Why we built it, who it helps, targets and roadmap |

### Three businesses, one voice agent

The dashboard has a business switcher. Each business has its own data, call scripts and status words, all defined in `lib/business.ts`.

| Business | Calls | Example |
|---|---|---|
| 🏭 ABC Auto Parts (Pune) | Suppliers | "PO 4521 ka maal dispatch hua?" → Delayed, 300 pcs early |
| 🍱 Annapurna Tiffin Service (Pune) | Vendors (sabzi, gas, dairy) and customers | "Kal ke 2 veg tiffin confirm kar doon?" → Confirmed / Skipping till Friday |
| 🏥 Sanjeevani Clinic & Pharmacy (Kolkata) | Medicine distributors and patients | "Kal 11:30 ka appointment, aa payenge?" → Rescheduled. A patient who mentions a symptom gets an urgent human call-back and the 108 number; the AI never gives medical advice. |

Open a business directly with `/dashboard?b=tiffin&r=customer` (`b` = `auto` / `tiffin` / `clinic`, `r` = `supplier` / `customer`).

To enable live providers, copy `.env.example` to `.env` and fill in the keys you have:

| Variable | Enables |
|---|---|
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `KIMI_API_KEY`, `ANTHROPIC_API_KEY` | AI models: understanding commands, extracting answers from calls, live call replies. Tried in order Gemini → Groq (free) → Mistral → Kimi → Claude; a busy or failing one is skipped for a while and the next answers. Nothing is answered from keyword rules: if every model is down, the assistant says so and asks again, a live call asks the person to repeat and then promises a call back, and a call that couldn't be read is marked "unclear" for a person. |
| `SARVAM_API_KEY` | Sarvam AI: Indian-language speech-to-text and text-to-speech |
| `TWILIO_*` + `PUBLIC_BASE_URL` | Real outbound phone calls and WhatsApp confirmations |

Any feature whose key is missing shows **"key not set"** and falls back to its demo behaviour.

### Local development (without Docker)

```bash
npm install
npm run dev        # http://localhost:3000
```

The SQLite database is created and seeded automatically in `.data/`. Use `POST /api/demo/reset` to restore the seed data. If `DEMO_RESET_TOKEN` is set (as on the shared deployment), send it in the `x-reset-token` header. Demo dates move forward each day on their own, so a reset is only needed to undo calls.

## Tech stack

- **Next.js 16** (App Router, TypeScript): UI plus backend route handlers in one app
- **SQLite + Drizzle ORM**: auto-migrated and seeded on first boot
- **Gemini, with Groq, Mistral, Kimi and Claude as backups**: intent parsing, live call replies and structured extraction; AI only, no keyword guessing
- **Sarvam AI**: Saarika (speech-to-text) and Bulbul (text-to-speech) for Indian languages
- **Twilio**: programmable voice (turn-based speech calls) and WhatsApp
- **Tailwind CSS**, Noto Sans (Latin, Devanagari, Tamil, Gujarati)
- Built with **Claude Code**, using **Wispr Flow** to dictate prompts and specs by voice

## Project structure

```
app/            pages and API route handlers
components/     UI components
lib/db/         schema, client (auto-migrate), seed data
lib/            providers, orders, date helpers
drizzle/        SQL migrations
docs/           pitch deck (PDF)
```

## Team Class A

- **Esha Kar** (Team Lead)
- **Himanshu Maurya**

Thank you to Scaler and Wispr for Build for Bharat.
