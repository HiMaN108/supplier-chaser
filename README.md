# Supplier Chaser

**A voice-first assistant that phones suppliers for small Indian manufacturers, so purchase teams stop spending their mornings asking "Has my order been dispatched?"**

The buyer says one sentence, for example *"Is hafte due hone wale saare unconfirmed orders ke suppliers ko call karo"*. Supplier Chaser then:

1. calls each supplier **in their language** (Hindi, Tamil, Gujarati, Punjabi, Marathi),
2. asks whether the PO was received, the dispatch date, and any shortage,
3. turns the free-form reply into a status, a promised date and a delay reason,
4. sends the supplier a WhatsApp confirmation,
5. updates the order list and gives the buyer a spoken summary: *"3 dispatched, 2 delayed, 1 unclear."*

> Built for **Build for Bharat** (Scaler × Wispr Flow), theme: *Livelihoods and small business*.

## Quick start

```bash
docker compose up --build
```

Open <http://localhost:3000>. **No API keys are needed.** Without keys the app runs in **Demo mode** with seed data, simulated supplier calls and browser speech.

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
| `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` | AI model (Gemini or Claude): understanding commands, extracting answers from calls, summaries |
| `SARVAM_API_KEY` | Sarvam AI: Indian-language speech-to-text and text-to-speech |
| `TWILIO_*` + `PUBLIC_BASE_URL` | Real outbound phone calls and WhatsApp confirmations |

Any feature whose key is missing shows **"key not set"** and falls back to its demo behaviour.

### Local development (without Docker)

```bash
npm install
npm run dev        # http://localhost:3000
```

The SQLite database is created and seeded automatically in `.data/`. Use `POST /api/demo/reset` to restore the seed data.

## Tech stack

- **Next.js 16** (App Router, TypeScript): UI plus backend route handlers in one app
- **SQLite + Drizzle ORM**: auto-migrated and seeded on first boot
- **Gemini or Claude** (switchable by env key): intent parsing and structured extraction, with a rule-based offline fallback
- **Sarvam AI**: Saarika (speech-to-text) and Bulbul (text-to-speech) for Indian languages
- **Twilio**: programmable voice (turn-based speech calls) and WhatsApp
- **Tailwind CSS**, Noto Sans (Latin, Devanagari, Tamil, Gujarati)

## Project structure

```
app/            pages and API route handlers
components/     UI components
lib/db/         schema, client (auto-migrate), seed data
lib/            providers, orders, date helpers
drizzle/        SQL migrations
```
