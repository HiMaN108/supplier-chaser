# Tech stack & architecture · v1.0 (LOCKED 28 Nov)

## Final stack
| Layer | Choice | Notes |
|---|---|---|
| App (frontend + backend) | **Next.js (App Router) + TypeScript**, Node runtime | One codebase, one container. The backend is Next.js **Route Handlers** (`app/api/**/route.ts`) plus server-side modules in `lib/`. No separate Express server. |
| Styling | Tailwind + shadcn/ui · Noto Sans (Latin + Devanagari + Tamil + Gujarati) | Mobile-first |
| Database | **SQLite** (`better-sqlite3`) via **Drizzle ORM** | File lives in `/data` (a Docker volume). Auto-migrates and seeds on first boot. Drizzle keeps a later move to Postgres to about an hour (dialect + connection only). |
| LLM | **Claude API** (Anthropic SDK), structured JSON output | Intent parsing, call-reply extraction, summary, translation |
| Buyer STT | **Sarvam AI Saarika** (code-mixed Indian languages) | Fallback without a key: browser Web Speech API |
| TTS | **Sarvam AI Bulbul** (hi/ta/gu/pa/en voices) | Fallback without a key: browser speechSynthesis |
| Real phone call | **Twilio Programmable Voice** · turn-based: `<Play>` (Sarvam audio) / `<Say>` + `<Gather input="speech" language="hi-IN">` webhooks | No WebSockets or media streams, so it runs in plain Next.js route handlers. About 2–3 s per turn, which is acceptable for a status call. |
| WhatsApp | Twilio WhatsApp Sandbox | Without a key: a WhatsApp-style message bubble on screen |
| Excel/CSV | SheetJS | Client-side parse, sent to `/api/orders/import` |
| Live updates | Polling every 1.5 s | Upgrade to SSE only if time allows |
| Packaging | **Dockerfile (Next standalone output) + docker-compose.yml**, port 3000, volume `./data` | A hard gate: must start with no `.env` |
| Live link + webhooks | Same Docker image on **Railway or Render** (with a persistent volume) | ngrok as backup during video recording |
| Build tooling | Claude Code + **Wispr Flow** for dictating prompts | Mention in the deck and video |

## Provider modes (key-driven, decided at runtime)
```
ANTHROPIC_API_KEY  missing → rule-based intent parser + scripted extraction (demo still works)
SARVAM_API_KEY     missing → browser Web Speech API / speechSynthesis
TWILIO_*           missing → "Real call: key not set" badge; all calls simulated
```
Settings page shows a status chip per provider: ✅ connected / ⚪ key not set.

## Real call flow (Twilio, turn-based)
```
POST /api/calls/real/start  → twilio.calls.create({ to, url: /api/twilio/voice?callId })
POST /api/twilio/voice      → TwiML: greeting (hi) + <Gather speech hi-IN action=/api/twilio/turn>
POST /api/twilio/turn       → SpeechResult → Claude decides next line (ask date / clarify / partial qty / close)
                              → TwiML: next <Say>/<Play> + <Gather>   … repeat (max ~5 turns)
POST /api/twilio/status     → no-answer / busy / completed → retry or mark No answer
on close                    → Claude extraction → update order → WhatsApp confirm
```

## Data model
- **suppliers**: id, name, contact_person, phone, city, language, reliability_score
- **orders**: id, po_number, supplier_id, item, quantity, due_date, status (pending|confirmed|dispatched|delayed|unclear|no_answer), promised_date, delay_reason, last_quote, updated_at
- **calls**: id, supplier_id, order_ids (json), mode (real|simulated), state (queued|dialling|talking|done|no_answer|failed), attempt, provider_call_id, transcript (json turns), transcript_en, extracted (json), confidence, started_at, ended_at
- **tasks**: id, type (call_back|follow_up|whatsapp), order_id, note, due_at, done
- **messages**: id, supplier_id, channel, body, status, sent_at

## Repo structure
```
supplier-chaser/
├── plan/                    # gitignored
├── app/
│   ├── page.tsx             # Home: mic + summary + live call cards
│   ├── orders/  orders/[id]/  suppliers/[id]/  settings/
│   └── api/  voice/stt · voice/tts · intent · chase · calls/[id] · calls/real/start
│            twilio/voice · twilio/turn · twilio/status · whatsapp · orders/import · summary
├── components/              # MicButton, CallCard, OrderRow, StatusBadge, PlanSheet…
├── lib/
│   ├── ai/                  # claude client, prompts, intent, extract, summary (+ rule-based fallbacks)
│   ├── voice/               # sarvam stt/tts + browser fallbacks
│   ├── calls/               # orchestrator, simulated driver, twilio driver
│   ├── db/                  # drizzle schema, client, migrate, seed
│   ├── providers.ts         # which keys are set
│   └── dates.ts             # "parson" / "agle somvaar" → date
├── data/seed/               # suppliers.json, orders.json, scripted-replies.json
├── Dockerfile · docker-compose.yml · .env.example · README.md
```
