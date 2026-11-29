"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/site/Logo";
import { useVoice } from "@/hooks/useVoice";
import type { Language } from "@/lib/db/schema";
import { LANGUAGE_CHIPS, LANGUAGE_NAMES, type LanguageChoice } from "@/lib/voice/languages";
import { BUSINESS_IDS, BUSINESSES, roleConfig, rolesOf, type BusinessId, type ContactRole } from "@/lib/business";

// The other side of a live call. Open /supplier on a phone (or a laptop), pick
// who this phone belongs to (a supplier, a tiffin customer, a patient...) and
// tap "Go online". When the business starts calls from its dashboard, this
// phone rings and the assistant talks to whoever answers, by voice.
//
// Phones get a full-screen app; wide screens get the same app inside a phone
// frame, with a short guide next to it. No native <select>: Windows draws its
// options white-on-white on a dark page.

type SupplierInfo = { id: number; name: string; contactPerson: string; language: Language; business: BusinessId; role: ContactRole };
type Ringing = { callId: number; from: string; poNumbers: string[] };
type Bubble = { speaker: "agent" | "supplier"; text: string };
type Screen = "setup" | "idle" | "ringing" | "call" | "ended";

const STORAGE_KEY = "supplier-phone-id";

function readSavedId(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 1;
  } catch {
    return 1;
  }
}

/** A two-tone phone ring made with WebAudio, so no audio file is needed. */
function startRingtone(ctx: AudioContext): () => void {
  let stopped = false;
  const ring = () => {
    if (stopped) return;
    const t = ctx.currentTime;
    for (const [offset, freq] of [[0, 480], [0, 620], [0.45, 480], [0.45, 620]] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.15, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.4);
    }
    navigator.vibrate?.([400, 100, 400]);
  };
  ring();
  const timer = setInterval(ring, 2000);
  return () => {
    stopped = true;
    clearInterval(timer);
    navigator.vibrate?.(0);
  };
}

export function SupplierPhone() {
  const [screen, setScreen] = useState<Screen>("setup");
  const [suppliers, setSuppliers] = useState<SupplierInfo[]>([]);
  const [supplierId, setSupplierId] = useState<number>(1);
  const [ringing, setRinging] = useState<Ringing | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sarvam, setSarvam] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const audioCtx = useRef<AudioContext | null>(null);
  const inCall = useRef<number | null>(null);
  const voice = useVoice({ sarvam });
  const { listen, speak, stopListening, stopSpeaking } = voice;

  const supplier = suppliers.find((s) => s.id === supplierId) ?? null;
  const callLog = useRef<HTMLUListElement | null>(null);

  // Keep the newest line of the conversation in view.
  useEffect(() => {
    const el = callLog.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [bubbles.length]);

  // Load suppliers + whether Sarvam is configured.
  useEffect(() => {
    // Restoring the saved choice from localStorage has to happen after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupplierId(readSavedId());
    fetch("/api/live/ring?supplierId=0", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { suppliers: SupplierInfo[] }) => setSuppliers(d.suppliers))
      .catch(() => setError("Can't reach the server."));
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setSarvam(Boolean(d.providers?.sarvam)))
      .catch(() => {});
  }, []);

  // While online and not in a call: heartbeat + check for an incoming call.
  useEffect(() => {
    if (screen !== "idle" && screen !== "ringing") return;
    let alive = true;
    const poll = async () => {
      try {
        const d = (await fetch(`/api/live/ring?supplierId=${supplierId}`, { cache: "no-store" }).then((r) => r.json())) as { ringing: Ringing | null };
        if (!alive) return;
        setRinging(d.ringing);
        setScreen((s) => (d.ringing ? "ringing" : s === "ringing" ? "idle" : s));
      } catch {}
    };
    poll();
    const t = setInterval(poll, 1000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [screen, supplierId]);

  // Ringtone while ringing.
  useEffect(() => {
    if (screen !== "ringing" || !audioCtx.current) return;
    return startRingtone(audioCtx.current);
  }, [screen]);

  // Call timer.
  useEffect(() => {
    if (screen !== "call") return;
    const started = Date.now();
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, [screen]);

  const goOnline = async () => {
    setError(null);
    try {
      localStorage.setItem(STORAGE_KEY, String(supplierId));
    } catch {}
    // Both need a tap: audio for the ringtone, the mic permission for the call.
    audioCtx.current ??= new AudioContext();
    await audioCtx.current.resume().catch(() => {});
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      setError(
        window.isSecureContext
          ? "Microphone permission was denied. Allow it in the browser settings and try again."
          : "The microphone needs HTTPS. Open this page through the https:// tunnel link, not the plain IP address.",
      );
      return;
    }
    setScreen("idle");
  };

  const converse = useCallback(
    async (callId: number, firstLine: string, language: Language) => {
      const choice = (LANGUAGE_CHIPS.some((c) => c.id === language) ? language : "auto") as LanguageChoice;
      let say = firstLine;
      let end = false;
      let silent = 0;
      while (inCall.current === callId) {
        setBubbles((b) => [...b, { speaker: "agent", text: say }]);
        setStatus("Assistant speaking…");
        await speak(say, language);
        if (end || inCall.current !== callId) break;

        setStatus("Listening… speak now");
        let heard = "";
        try {
          heard = (await listen(choice)).transcript.trim();
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
        if (inCall.current !== callId) break;
        if (!heard && ++silent < 2) {
          setStatus("Didn't catch that, listening again…");
          continue;
        }
        silent = 0;
        if (heard) setBubbles((b) => [...b, { speaker: "supplier", text: heard }]);

        setStatus("Thinking…");
        const res = await fetch("/api/live/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ callId, text: heard }),
        }).catch(() => null);
        if (!res?.ok) break;
        const r = (await res.json()) as { say: string; end: boolean };
        say = r.say;
        end = r.end;
      }
      if (inCall.current === callId) {
        inCall.current = null;
        setStatus("Call ended");
        setScreen("ended");
      }
    },
    [listen, speak],
  );

  const answer = async () => {
    if (!ringing) return;
    const callId = ringing.callId;
    setScreen("call");
    setBubbles([]);
    setSeconds(0);
    setError(null);
    setStatus("Connecting…");
    const res = await fetch("/api/live/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callId }),
    }).catch(() => null);
    if (!res?.ok) {
      setError("The call was missed.");
      setScreen("idle");
      return;
    }
    const { say, language } = (await res.json()) as { say: string; language: Language };
    inCall.current = callId;
    void converse(callId, say, language);
  };

  const decline = async () => {
    if (!ringing) return;
    await fetch("/api/live/decline", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ callId: ringing.callId }) }).catch(() => {});
    setRinging(null);
    setScreen("idle");
  };

  const hangUp = async () => {
    const callId = inCall.current;
    inCall.current = null;
    stopListening();
    stopSpeaking();
    setStatus("Call ended");
    setScreen("ended");
    if (callId) await fetch("/api/live/hangup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ callId }) }).catch(() => {});
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const who = supplier ? roleConfig(supplier.business, supplier.role) : null;
  const biz = supplier ? BUSINESSES[supplier.business] : null;
  const online = screen !== "setup";

  const phoneScreen = (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-1 flex-col px-5 pb-6 pt-5 lg:min-h-0 lg:max-w-none lg:px-6 lg:pt-10">
      {/* Top row: brand on phones (the desktop guide shows it), online state everywhere. */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="lg:hidden">
          <Logo href="/" />
        </span>
        <span className="hidden text-xs font-semibold uppercase tracking-[0.18em] text-white/45 lg:block">{who ? `${who.contact.en} phone` : "Live phone"}</span>
        <span
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${online ? "bg-mint/15 text-mint" : "bg-white/10 text-white/60"}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${online ? "animate-pulse bg-mint" : "bg-white/40"}`} />
          {online ? "Online" : "Offline"}
        </span>
      </div>

      {error && <p className="mb-4 rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}

      {screen === "setup" && <ContactPicker contacts={suppliers} selected={supplierId} onSelect={setSupplierId} onGoOnline={goOnline} />}

      {screen === "idle" && supplier && who && biz && (
        <section className="flex flex-1 flex-col items-center text-center">
          <div className="relative mt-6 flex h-36 w-36 items-center justify-center">
            <span className="absolute inset-0 animate-ripple rounded-full bg-mint/30" />
            <span className="absolute inset-0 animate-ripple rounded-full bg-mint/20 [animation-delay:1.2s]" />
            <Avatar name={supplier.name} size="lg" />
          </div>
          <p className="mt-6 font-display text-2xl font-bold tracking-tight">{supplier.name}</p>
          <p className="text-sm text-white/55">
            {supplier.contactPerson !== supplier.name ? `${supplier.contactPerson} · ` : ""}
            {LANGUAGE_NAMES[supplier.language]}
          </p>
          <p className="mt-4 rounded-full bg-white/5 px-4 py-2 text-sm text-white/80 ring-1 ring-white/10">Waiting for a call from {biz.emoji} {biz.name}</p>

          <div className="mt-auto w-full rounded-2xl border border-white/10 bg-white/5 p-4 text-left text-sm">
            <p className="font-semibold text-white">Make it ring</p>
            <p className="mt-1 text-white/60">
              Keep this screen open. On the dashboard, open {biz.name} → {who.tab} and say:
            </p>
            <p className="mt-2 rounded-xl bg-lime/15 px-3 py-2 font-medium text-lime">“{who.example}”</p>
            <Link href={`/dashboard?b=${supplier.business}&r=${supplier.role}`} target="_blank" className="mt-3 inline-block text-xs font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline">
              Open the dashboard ↗
            </Link>
          </div>
          <button onClick={() => setScreen("setup")} className="mt-4 text-sm text-white/55 underline-offset-4 hover:text-white hover:underline">
            Change who this phone is
          </button>
        </section>
      )}

      {screen === "ringing" && ringing && (
        <section className="flex flex-1 flex-col items-center text-center">
          <p className="mt-4 text-sm font-semibold uppercase tracking-[0.2em] text-mint">Incoming call</p>
          <div className="relative mt-10 flex h-40 w-40 items-center justify-center">
            <span className="absolute inset-0 animate-ripple rounded-full bg-peach/40" />
            <span className="absolute inset-0 animate-ripple rounded-full bg-peach/30 [animation-delay:0.8s]" />
            <span className="absolute inset-0 animate-ripple rounded-full bg-peach/20 [animation-delay:1.6s]" />
            <span className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-ink bg-peach text-5xl shadow-[4px_4px_0_#1a1a1a]" aria-hidden>
              {biz?.emoji ?? "📞"}
            </span>
          </div>
          <p className="mt-8 font-display text-3xl font-bold tracking-tight">{ringing.from}</p>
          <p className="mt-1 text-white/60">AI assistant · about {ringing.poNumbers.join(", ")}</p>
          <div className="mt-auto grid w-full grid-cols-2 gap-6 pt-10">
            <CallButton label="Decline" tone="red" onClick={decline} icon="✕" />
            <CallButton label="Answer" tone="green" onClick={answer} icon="📞" pulse />
          </div>
        </section>
      )}

      {(screen === "call" || screen === "ended") && (
        <section className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach text-xl" aria-hidden>
              {biz?.emoji ?? "📞"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{ringing?.from ?? "Call"}</p>
              <p className="text-xs tabular-nums text-white/55">{screen === "call" ? `On call · ${mmss}` : `Call ended · ${mmss}`}</p>
            </div>
            {screen === "call" && <VoiceMeter phase={voice.phase} />}
          </div>

          {screen === "call" && (
            <p
              className={`mt-3 self-center rounded-full px-3 py-1 text-xs font-semibold ${
                voice.phase === "listening" ? "bg-mint/15 text-mint" : voice.phase === "speaking" ? "bg-lav/15 text-lav" : "bg-peach/15 text-peach"
              }`}
            >
              {voice.phase === "listening" ? "🎙️ Your turn, speak now" : status}
            </p>
          )}
          {voice.interim && voice.phase === "listening" && <p className="mt-2 text-center text-sm italic text-white/60">“{voice.interim}”</p>}

          <ul ref={callLog} className="mt-3 min-h-40 flex-1 space-y-2.5 overflow-y-auto pr-1 lg:min-h-0">
            {bubbles.map((b, i) => (
              <li key={i} className={`flex flex-col ${b.speaker === "agent" ? "items-start" : "items-end"}`}>
                <span className="mb-0.5 px-1 text-[10px] font-bold uppercase tracking-wider text-white/40">{b.speaker === "agent" ? "AI assistant" : "You"}</span>
                <span
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug ${
                    b.speaker === "agent" ? "rounded-tl-sm bg-white/10 text-white" : "rounded-tr-sm bg-mint text-ink"
                  }`}
                >
                  {b.text}
                </span>
              </li>
            ))}
          </ul>

          {screen === "call" ? (
            <div className="mt-4 flex items-end justify-center gap-8">
              {voice.phase === "listening" && <CallButton label="Done speaking" tone="mint" onClick={stopListening} icon="✓" />}
              <CallButton label="Hang up" tone="red" onClick={hangUp} icon="✕" />
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
              <p className="text-2xl" aria-hidden>✅</p>
              <p className="mt-1 font-semibold">Call finished</p>
              <p className="mt-1 text-sm text-white/55">The business sees what you agreed on its dashboard, with a WhatsApp-style confirmation.</p>
              <button onClick={() => setScreen("idle")} className="mt-3 w-full rounded-full bg-white/10 py-3 font-semibold transition hover:bg-white/15">
                Back to waiting
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );

  return (
    <div className="relative min-h-dvh overflow-hidden bg-night text-white [color-scheme:dark]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_-10%,rgba(3,79,70,0.85),transparent_55%)]" />
      <div className="relative mx-auto flex min-h-dvh max-w-6xl lg:items-center lg:justify-center lg:gap-16 lg:px-8 lg:py-10">
        {/* Desktop guide */}
        <aside className="hidden max-w-md flex-1 lg:block">
          <Logo href="/" />
          <h1 className="mt-10 font-display text-5xl font-bold leading-[1.05] tracking-[-0.03em]">
            Be the supplier. <span className="font-serif font-normal italic text-lav">Take the AI’s call.</span>
          </h1>
          <p className="mt-4 text-white/60">This page turns any browser into a phone line, so you can hear exactly what a supplier, a tiffin customer or a patient hears.</p>
          <ol className="mt-8 space-y-4">
            {[
              ["Pick who you are", "Any contact from the three businesses."],
              ["Go online", "Allow the mic. This page now rings like a phone."],
              ["Start calls from the dashboard", "On another tab or device, ask the assistant to call."],
              ["Answer and talk", "Speak naturally, in your own language."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lime font-bold text-ink">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="text-sm text-white/55">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={supplier ? `/dashboard?b=${supplier.business}&r=${supplier.role}` : "/dashboard"} target="_blank" className="rounded-xl bg-cobalt px-5 py-3 font-semibold transition hover:bg-cobalt-2">
              Open the dashboard ↗
            </Link>
            <Link href="/" className="rounded-xl border border-white/15 px-5 py-3 font-semibold text-white/80 transition hover:bg-white/5">
              Home
            </Link>
          </div>
          <p className="mt-6 text-xs text-white/40">Voice: {sarvam ? "Sarvam AI (Indian languages)" : "browser speech"} · works best in Chrome</p>
        </aside>

        {/* The phone: full screen on phones, framed on wide screens */}
        <div className="flex w-full flex-1 lg:w-[400px] lg:flex-none">
          <div className="relative flex w-full flex-col overflow-hidden lg:h-[800px] lg:rounded-[3rem] lg:border-[10px] lg:border-black lg:bg-night lg:shadow-[0_40px_120px_-20px_rgba(0,0,0,0.85)] lg:ring-1 lg:ring-white/10">
            <span className="absolute left-1/2 top-2 hidden h-6 w-28 -translate-x-1/2 rounded-full bg-black lg:block" aria-hidden />
            {phoneScreen}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Pieces ----------

const SHORT_NAME: Record<BusinessId, string> = { auto: "Auto parts", tiffin: "Tiffin", clinic: "Clinic" };
const AVATAR_TONES = ["bg-lav", "bg-peach", "bg-mint", "bg-lime", "bg-pink"];

function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const initials = name
    .replace(/[^A-Za-z ]/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const tone = AVATAR_TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  const box = size === "lg" ? "h-24 w-24 text-3xl border-2 shadow-[4px_4px_0_#1a1a1a]" : "h-10 w-10 text-sm";
  return <span className={`relative flex shrink-0 items-center justify-center rounded-full border-ink font-display font-bold text-ink ${tone} ${box}`}>{initials || "?"}</span>;
}

/** Business tabs → supplier/customer tabs → contact cards. Same look on every OS. */
function ContactPicker({
  contacts,
  selected,
  onSelect,
  onGoOnline,
}: {
  contacts: SupplierInfo[];
  selected: number;
  onSelect: (id: number) => void;
  onGoOnline: () => void;
}) {
  const current = contacts.find((c) => c.id === selected);
  const [business, setBusiness] = useState<BusinessId | null>(null);
  const [role, setRole] = useState<ContactRole | null>(null);
  const b = business ?? current?.business ?? "auto";
  const r = role ?? (business ? "supplier" : current?.role) ?? "supplier";
  const list = contacts.filter((c) => c.business === b && c.role === r);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <h2 className="font-display text-2xl font-bold tracking-tight">Whose phone is this?</h2>
      <p className="mt-1 text-sm text-white/55">Pick a contact. When the business calls them, this screen rings.</p>

      <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 lg:-mx-6 lg:px-6" role="tablist" aria-label="Business">
        {BUSINESS_IDS.map((id) => {
          const on = id === b;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={on}
              onClick={() => {
                setBusiness(id);
                setRole("supplier");
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
                on ? "border-cream bg-cream text-ink" : "border-white/15 text-white/75 hover:border-white/40"
              }`}
            >
              <span aria-hidden>{BUSINESSES[id].emoji}</span>
              {SHORT_NAME[id]}
            </button>
          );
        })}
      </div>

      {rolesOf(b).length > 1 && (
        <div className="mt-3 grid grid-cols-2 rounded-xl bg-white/5 p-1 ring-1 ring-white/10" role="tablist" aria-label="Contact type">
          {rolesOf(b).map((id) => {
            const cfg = roleConfig(b, id);
            const on = id === r;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={on}
                onClick={() => setRole(id)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${on ? "bg-white/15 text-white" : "text-white/55 hover:text-white"}`}
              >
                {cfg.emoji} {cfg.tab}
              </button>
            );
          })}
        </div>
      )}

      <ul className="-mx-1 mt-3 min-h-48 flex-1 space-y-2 overflow-y-auto px-1 pb-2 lg:min-h-0" role="radiogroup" aria-label="Contacts">
        {list.length === 0 && <li className="py-8 text-center text-sm text-white/45">Loading contacts…</li>}
        {list.map((c) => {
          const on = c.id === selected;
          return (
            <li key={c.id}>
              <button
                role="radio"
                aria-checked={on}
                onClick={() => onSelect(c.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  on ? "border-lime bg-lime/10 ring-1 ring-lime" : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                }`}
              >
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block truncate text-xs text-white/55">
                    {c.contactPerson !== c.name ? `${c.contactPerson} · ` : ""}
                    {LANGUAGE_NAMES[c.language]}
                  </span>
                </span>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold ${on ? "border-lime bg-lime text-ink" : "border-white/30"}`}
                  aria-hidden
                >
                  {on ? "✓" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 -mx-5 mt-2 bg-gradient-to-t from-night via-night to-transparent px-5 pb-1 pt-4 lg:-mx-6 lg:px-6">
        <button
          onClick={onGoOnline}
          disabled={!current}
          className="w-full rounded-full border-2 border-ink bg-mint py-4 text-lg font-bold text-ink shadow-[4px_4px_0_#000] transition active:translate-y-0.5 active:shadow-none disabled:opacity-50"
        >
          Go online{current ? ` as ${current.name.split(" ")[0]}` : ""}
        </button>
        <p className="mt-2 text-center text-xs text-white/40">Needs the microphone. Calls only reach you while this page is open.</p>
      </div>
    </section>
  );
}

function CallButton({ label, tone, onClick, icon, pulse = false }: { label: string; tone: "red" | "green" | "mint"; onClick: () => void; icon: string; pulse?: boolean }) {
  const bg = tone === "red" ? "bg-red-500 hover:bg-red-600" : tone === "green" ? "bg-green-500 hover:bg-green-600" : "bg-mint text-ink hover:bg-mint/90";
  return (
    <button onClick={onClick} aria-label={label} className="flex flex-col items-center gap-2">
      <span className={`relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-2xl shadow-lg transition active:scale-95 ${bg}`}>
        {pulse && <span className="absolute inset-0 animate-ripple rounded-full bg-green-400/50" />}
        <span className="relative">{icon}</span>
      </span>
      <span className="text-xs font-semibold text-white/70">{label}</span>
    </button>
  );
}

/** Five bars that move while someone is talking. */
function VoiceMeter({ phase }: { phase: string }) {
  const active = phase === "listening" || phase === "speaking";
  const color = phase === "listening" ? "bg-mint" : "bg-lav";
  return (
    <span className="flex h-6 items-center gap-[3px]" aria-hidden>
      {[0.5, 0.9, 0.65, 1, 0.55].map((h, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full ${active ? `${color} animate-wave` : "bg-white/25"}`}
          style={{ height: `${h * 22}px`, animationDelay: `${i * 0.11}s` }}
        />
      ))}
    </span>
  );
}
