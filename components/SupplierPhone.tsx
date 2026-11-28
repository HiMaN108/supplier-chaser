"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useVoice } from "@/hooks/useVoice";
import type { Language } from "@/lib/db/schema";
import { LANGUAGE_CHIPS, LANGUAGE_NAMES, type LanguageChoice } from "@/lib/voice/languages";

// The supplier's side of a live call. Open /supplier on a phone, pick the
// supplier, tap "Go online". When the buyer starts a chase, this phone rings and
// the assistant talks to whoever answers, by voice.

type SupplierInfo = { id: number; name: string; contactPerson: string; language: Language };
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

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-slate-950 px-4 py-6 text-white">
      <header className="mb-6 text-center">
        <p className="text-xs uppercase tracking-widest text-slate-400">Supplier phone</p>
        <p className="text-lg font-semibold">{supplier ? supplier.name : "…"}</p>
        {supplier && (
          <p className="text-sm text-slate-400">
            {supplier.contactPerson} · {LANGUAGE_NAMES[supplier.language]}
          </p>
        )}
      </header>

      {error && <p className="mb-4 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200">{error}</p>}

      {screen === "setup" && (
        <section className="flex flex-1 flex-col gap-4">
          <label className="text-sm text-slate-300" htmlFor="supplier">
            This phone belongs to
          </label>
          <select
            id="supplier"
            value={supplierId}
            onChange={(e) => setSupplierId(Number(e.target.value))}
            className="rounded-xl bg-slate-800 px-3 py-3 text-base"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({LANGUAGE_NAMES[s.language]})
              </option>
            ))}
          </select>
          <p className="text-sm text-slate-400">
            When the buyer says &ldquo;chase my suppliers&rdquo;, this phone rings and the AI assistant talks to you. Answer in your own words, like a real call.
          </p>
          <button onClick={goOnline} className="mt-auto rounded-full bg-green-500 py-4 text-lg font-semibold text-slate-950">
            Go online
          </button>
        </section>
      )}

      {screen === "idle" && (
        <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <span className="h-3 w-3 animate-pulse rounded-full bg-green-400" />
          <p className="text-slate-300">Online, waiting for calls</p>
          <p className="max-w-xs text-sm text-slate-500">Keep this screen open. On the buyer screen, say &ldquo;chase all orders due this week&rdquo;.</p>
          <button onClick={() => setScreen("setup")} className="mt-6 text-sm text-slate-400 underline">
            Change supplier
          </button>
        </section>
      )}

      {screen === "ringing" && ringing && (
        <section className="flex flex-1 flex-col items-center justify-between py-8 text-center">
          <div>
            <p className="animate-pulse text-sm text-slate-400">Incoming call…</p>
            <p className="mt-3 text-3xl font-semibold">{ringing.from}</p>
            <p className="mt-1 text-slate-400">About {ringing.poNumbers.join(", ")}</p>
          </div>
          <div className="flex w-full justify-around">
            <button onClick={decline} aria-label="Decline" className="flex h-20 w-20 items-center justify-center rounded-full bg-red-500 text-3xl">
              ✕
            </button>
            <button onClick={answer} aria-label="Answer" className="flex h-20 w-20 animate-bounce items-center justify-center rounded-full bg-green-500 text-3xl">
              📞
            </button>
          </div>
        </section>
      )}

      {(screen === "call" || screen === "ended") && (
        <section className="flex flex-1 flex-col">
          <div className="mb-3 text-center">
            <p className="text-sm text-slate-400">{screen === "call" ? `${ringing?.from ?? "Buyer"} · ${mmss}` : `Call ended · ${mmss}`}</p>
            <p className={`mt-1 text-sm ${voice.phase === "listening" ? "text-green-400" : "text-slate-300"}`}>
              {voice.phase === "listening" && <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-green-400" />}
              {status}
            </p>
            {voice.interim && voice.phase === "listening" && <p className="mt-1 text-sm italic text-slate-400">{voice.interim}</p>}
          </div>

          <ul className="flex-1 space-y-2 overflow-y-auto">
            {bubbles.map((b, i) => (
              <li key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-[15px] ${b.speaker === "agent" ? "bg-slate-800" : "ml-auto bg-green-600"}`}>
                {b.text}
              </li>
            ))}
          </ul>

          {screen === "call" ? (
            <div className="mt-4 flex items-center justify-center gap-6">
              {voice.phase === "listening" && (
                <button onClick={stopListening} className="rounded-full bg-slate-700 px-4 py-3 text-sm">
                  Done speaking
                </button>
              )}
              <button onClick={hangUp} aria-label="Hang up" className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 text-2xl">
                ✕
              </button>
            </div>
          ) : (
            <button onClick={() => setScreen("idle")} className="mt-4 rounded-full bg-slate-800 py-3">
              Back to waiting
            </button>
          )}
        </section>
      )}
    </main>
  );
}
