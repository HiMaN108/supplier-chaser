# Build for Bharat (Scaler × Wispr Flow): Round 2 rules
Source: hackos.scaler.com/wispr/dashboard.html (read 28 Nov 2026)

## Deadline
- **Submit by Mon 30 Nov, 11:59 pm.** You can submit only once, and one teammate submits for the team (Team "Class A": Himanshu + Esha).
- After you click Submit, links are checked within about a minute. If a check fails (repo private, video private or too long), the submission goes back to draft and you get an email. Once verified, it's final. A draft that is never submitted is auto-submitted at the deadline.
- R2 results and finale shortlist: 2 Dec. **Finale on campus: 13 Dec.** Round 3 continues the same idea, so build for the long term.

## Theme
Pick one of 5 themes. **Ours: "Livelihoods and small business".**
Brief: "The main task in your product is done by speaking. Think of something people in India do today by typing, tapping or filling forms, and make it work by voice." One core flow that works end to end. Not a full product.

## How to approach it (their 4 steps, which likely mirror evaluation)
1. **Judge the idea:** is the problem real and frequent, and does voice make it better?
2. **Design it voice-first:** people finish the main flow by speaking.
3. **Build a working prototype:** use a coding tool and **Wispr Flow** for one narrow use case.
4. **Test it:** a few real users should finish the task unaided. → **We need 2–3 real user tests (purchase execs), recorded or quoted.**

## Deliverables
### 1. Code on GitHub (required, a HARD GATE)
- Public repo, kept public until R2 results (until R3 ends if shortlisted).
- **`docker-compose.yml`** must start the app with one command: `docker compose up`.
- Expose a port (e.g. `3000:3000`). That port must show OUR app, not a default server page.
- **Must start and show the main screen with NO secret keys and NO .env file.** Features that need a key show "key not set".
- `.env.example` with every variable and placeholder values.
- **≥ ~300 lines of our own code** written during the hackathon. A starter template with small changes fails.
- Tip from the organisers: have a friend clone the repo and run it before submitting.

### 2. YouTube demo (required)
- Public or unlisted, **≤ 3 min**, shows the product working. Vimeo and Drive links are rejected.

### 3. Pitch deck PDF (required)
- ≤ 30 pages, ≤ 10 MB. **Only the text is read, not the images**, so write key points as text.
- Must cover:
  - Problem and solution
  - Who it's for, and addressable market (how many users)
  - **Dependencies** (voice providers, models, APIs), with cost and availability risks and what happens if they get costly or stop working
  - Launch / go-to-market plan

### 4. Live link (optional, a small bonus)
- Public URL, same prototype as the repo, reachable during evaluation. We host it ourselves. Cannot sit behind a login.

## Implications for our build
- **No-keys "Demo mode" is mandatory**, not a nice-to-have. Seed data plus simulated calls plus browser speech must work with zero keys. Real STT, Claude and Twilio switch on only when keys are present.
- **Self-contained DB:** SQLite (or a Postgres container inside compose). No cloud-only DB dependency.
- Twilio webhooks need a public URL. Host the same Docker image (Railway / Render / Fly) for the live link and the real-call demo, or use ngrok during video recording.
- Use Wispr Flow while building (dictating prompts) and mention it in the video/deck.
