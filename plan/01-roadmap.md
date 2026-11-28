# Roadmap — Round 2 · DRAFT v0.2

Now: Sat 28 Nov morning · **HARD deadline: Mon 30 Nov, 11:59 pm** · Our target: submit Mon 30 Nov by **8 pm**
Timeline: Day 1 = Sat 28 · Day 2 = Sun 29 · Day 3 = Mon 30. See `04-hackathon-rules.md`.

## Guiding rules
1. **Demo-first.** Every hour goes toward the 3-minute demo. If judges won't see it, it waits.
2. **Always deployable.** `main` deploys to a live URL from Day 0 evening. Never break main.
3. **Real where it matters, simulated where it's risky.** One *real* phone call to a real phone = the wow moment. Everything else must also work in "Simulated mode" so the stage demo can never die.
4. **Feature freeze: Mon 30 Nov, 12 PM.** Afternoon = video + deck + clean-clone docker test. After that, only bug fixes, demo video, README.

## Submission gates (fail any = disqualified)
- [ ] Public GitHub repo · `docker compose up` → app on :3000 · works with **no .env / no keys** · `.env.example`
- [ ] YouTube video ≤ 3 min · Pitch deck PDF (text-heavy) · (bonus) live link
- [ ] Clean-clone test on a second laptop (Esha's)

## What "working model" means for us (definition of done)
- [ ] Buyer speaks a Hinglish command in the browser → system understands it (real STT + LLM, not hardcoded)
- [ ] Plan read-back + voice confirm ("haan" / "ruko")
- [ ] Orders come from seed data **and** an uploaded Excel/CSV
- [ ] AI calls a supplier — **real phone call** in Hindi (at least one language end-to-end), AI asks PO questions and listens
- [ ] Supplier's free-form reply → LLM extracts status / date / qty / reason → order row updates live
- [ ] Vague answer → clarifying question → Unclear if still vague (proves our "main risk" mitigation)
- [ ] WhatsApp confirmation message sent to supplier
- [ ] Spoken summary + 2 follow-up voice commands work
- [ ] Simulated-call mode for remaining suppliers (Tamil, Gujarati scripted voices) so a batch of 7 runs in ~60s
- [ ] Supplier reliability score on supplier page (cheap to build, strong story)

## Phases

### Phase 0 — Plan & setup (Day 0 · today, ~4 hrs)
- [ ] Lock decisions in `03-open-questions.md`
- [ ] Create accounts + API keys (see tech stack) — **start Twilio/WhatsApp today, verification can take time**
- [ ] GitHub repo, branch rules, README skeleton
- [x] Scaffold Next.js + SQLite + Dockerfile (standalone verified with no keys) · [ ] docker compose test (Docker not installed yet)
- [x] Seed data (10 suppliers, 15 POs, dates relative to boot day)
- **Exit:** live URL + everyone can run locally + keys tested with a 5-line script each

### Phase 1 — Core loop, simulated (Day 1 morning)
- [x] DB schema + seed (suppliers, orders, calls, call_turns, tasks)
- [ ] Orders screen + Order detail + Home with summary card (static UI from DB)
- [x] Buyer voice input: mic → STT → transcript shown
- [x] Intent parser (LLM, structured output): `chase_orders{filter}`, `recall_supplier{name}`, `list_risky`, `send_whatsapp{filter}`, `confirm`, `cancel`
- [x] Plan read-back via TTS + Start/Cancel
- **Exit:** speak command → see plan → confirm ✅ (done 28 Nov; verified in demo mode, live Sarvam/Claude untested until keys added)

### Phase 2 — Call engine (Day 1 afternoon → Day 2 morning)
- [ ] Call orchestrator: queue of calls, status Dialling → Talking → Done, live updates to UI (polling or SSE)
- [ ] **Simulated call** driver: scripted supplier replies (Hindi/Tamil/Gujarati) played with TTS
- [ ] **Real call** driver: outbound phone call via voice-agent provider, agent prompt per PO + language
- [ ] Post-call extraction (LLM → JSON: status, dispatch_date, qty, reason, confidence, quote)
- [ ] Rules: confidence < 0.7 or vague → Unclear + follow-up; no answer → retry/No answer; "human chahiye" → Call-back task
- **Exit:** real phone rings, conversation in Hindi, order row turns red/green on screen

### Phase 3 — Close the loop (Day 2 afternoon)
- [ ] WhatsApp confirmation after each call
- [ ] Spoken summary + follow-up commands
- [ ] Excel/CSV upload of orders
- [ ] Transcript view: original + English translation
- [ ] Relative date → calendar date ("parson" → 30 Nov) shown both ways
- [ ] Supplier reliability score
- **Exit:** full demo story runs end-to-end

### Phase 4 — Polish & demo (Day 3)
- [ ] Mobile layout polish, Devanagari/Tamil fonts, loading states
- [ ] Error-path demos (noise retry, ambiguous "Sharma" buttons)
- [ ] Demo script rehearsed 3×, backup recorded video
- [ ] README (problem, architecture diagram, how to run, screenshots)
- [ ] Final deploy, tag `v1.0`
- **Exit:** submitted 2+ hours before deadline

## Hour-by-hour (fill in after team roles are known)
| Day | Slot | Person A | Person B | Person C |
|---|---|---|---|---|
| Sat 28 | AM | | | |
| Sat 28 | PM | | | |
| 1 | AM | | | |
| 1 | PM | | | |
| 2 | AM | | | |
| 2 | PM | | | |
| 3 | AM | | | |
| 3 | PM | Freeze → demo | | |

## Cut list (drop in this order if behind)
1. Tally/Zoho (never in scope — mention as roadmap)
2. Supplier reliability score
3. Excel upload (keep seed data)
4. Real calls in Tamil/Gujarati (keep Hindi real, others simulated)
5. Follow-up commands beyond 2
6. Translation view
