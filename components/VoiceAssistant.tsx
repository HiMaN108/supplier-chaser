"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useVoice, type HeardResult } from "@/hooks/useVoice";
import type { AssistantReply, Plan } from "@/lib/assistant";
import type { Intent } from "@/lib/ai/intent";
import type { Language } from "@/lib/db/schema";
import { LANGUAGE_CHIPS, type LanguageChoice } from "@/lib/voice/languages";
import { PlanCard } from "./PlanCard";
import { roleConfig, type BusinessId, type ContactRole } from "@/lib/business";

const MIN_CONFIDENCE = 0.7;

type Turn = { role: "user" | "assistant"; text: string };
type Choice = { options: { supplierId: number; name: string; city: string }[]; intent: Intent };

const SORRY: Record<"hi" | "en", string> = {
  hi: "माफ़ कीजिए, सुनाई नहीं दिया। फिर से बोलिए।",
  en: "Sorry, I didn't catch that. Please say it again.",
};
const STARTING: Record<"hi" | "en", (n: number) => string> = {
  hi: (n) => `ठीक है, ${n} कॉल शुरू कर रही हूँ।`,
  en: (n) => `Okay, starting ${n} call${n === 1 ? "" : "s"}.`,
};

export function VoiceAssistant({
  sarvam,
  business,
  role,
  onRole,
  onNavigate,
  onHighlight,
  onCallsQueued,
  announcement,
}: {
  sarvam: boolean;
  /** The business and tab open on the dashboard; commands are scoped to them. */
  business: BusinessId;
  role: ContactRole;
  /** The command was about the other side (e.g. "call the patients"): switch tabs. */
  onRole: (role: ContactRole) => void;
  /** "Open the clinic", "PO 4521 kholo". */
  onNavigate: (to: { business?: BusinessId; role?: ContactRole; orderId?: number }) => void;
  onHighlight: (ids: number[]) => void;
  onCallsQueued: (batchId: string, language: Language) => void;
  /** Text to speak when it changes (e.g. the batch summary). */
  announcement: { id: string; text: string } | null;
}) {
  const voice = useVoice({ sarvam });
  const roleCfg = roleConfig(business, role);
  const [choice, setChoice] = useState<LanguageChoice>("auto");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [plan, setPlanState] = useState<Plan | null>(null);
  const [pendingChoice, setPendingChoice] = useState<Choice | null>(null);
  const [thinking, setThinking] = useState(false);
  const [editGuess, setEditGuess] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Who understood the last command: shown under the reply, so the fallback is visible.
  const [source, setSource] = useState<string | null>(null);
  const failures = useRef(0);
  const replyLang = useRef<Language>("hi");

  // Mirror of `plan` readable inside async voice handlers without stale closures.
  const planRef = useRef<Plan | null>(null);
  const setPlan = useCallback((p: Plan | null) => {
    planRef.current = p;
    setPlanState(p);
  }, []);

  const say = useCallback(
    async (text: string) => {
      setTurns((t) => [...t.slice(-6), { role: "assistant", text }]);
      await voice.speak(text, replyLang.current);
    },
    [voice],
  );

  const short = () => (replyLang.current === "en" ? "en" : "hi");

  const lastAnnounced = useRef<string | null>(null);
  useEffect(() => {
    if (!announcement || lastAnnounced.current === announcement.id) return;
    lastAnnounced.current = announcement.id;
    void say(announcement.text);
  }, [announcement, say]);

  const startCalls = useCallback(async () => {
    const p = planRef.current;
    if (!p) return;
    setThinking(true);
    try {
      const res = await fetch("/api/chase/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suppliers: p.suppliers.map((s) => ({ supplierId: s.supplierId, orderIds: s.orders.map((o) => o.id) })) }),
      });
      if (!res.ok) throw new Error("Could not start calls");
      const { batchId } = (await res.json()) as { batchId: string };
      setPlan(null);
      onCallsQueued(batchId, replyLang.current);
      await say(STARTING[short()](p.suppliers.length));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start calls");
    } finally {
      setThinking(false);
    }
  }, [onCallsQueued, say, setPlan]);

  const cancelPlan = useCallback(async (spoken?: string) => {
    setPlan(null);
    setPendingChoice(null);
    onHighlight([]);
    if (spoken) await say(spoken);
  }, [onHighlight, say, setPlan]);

  // Handles a reply from /api/assistant. Returns true if we should listen again (hands-free follow-up).
  const handleReply = useCallback(
    async (reply: AssistantReply): Promise<boolean> => {
      switch (reply.kind) {
        case "plan":
          setPendingChoice(null);
          setPlan(reply.plan);
          onHighlight(reply.plan.suppliers.flatMap((s) => s.orders.map((o) => o.id)));
          await say(reply.say);
          return true; // wait for "haan" / "ruko"
        case "confirm":
          if (planRef.current) await startCalls();
          else await say(replyLang.current === "en" ? "There's nothing to start yet." : "अभी शुरू करने के लिए कुछ नहीं है।");
          return false;
        case "cancel":
          await cancelPlan(reply.say);
          return false;
        case "choose":
          setPendingChoice({ options: reply.options, intent: reply.intent });
          await say(reply.say);
          return false;
        case "answer":
          if (reply.orderIds) onHighlight(reply.orderIds);
          await say(reply.say);
          return false;
        case "not_understood":
          await say(reply.say);
          return false;
        case "navigate":
          await cancelPlan();
          await say(reply.say);
          onNavigate({ business: reply.business, role: reply.role, orderId: reply.orderId });
          return false;
      }
    },
    [cancelPlan, onHighlight, onNavigate, say, setPlan, startCalls],
  );

  const send = useCallback(
    async (text: string, extra: { chosenSupplierId?: number; intent?: Intent } = {}): Promise<boolean> => {
      setError(null);
      setEditGuess(null);
      if (text) setTurns((t) => [...t.slice(-6), { role: "user", text }]);
      setThinking(true);
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, awaitingConfirm: Boolean(planRef.current), business, role, ...extra }),
        });
        if (!res.ok) throw new Error("Assistant is unavailable");
        const data = (await res.json()) as { reply: AssistantReply; intent: Intent; role?: ContactRole; source?: string };
        setSource(data.source ?? null);
        replyLang.current = data.intent.replyLanguage;
        if (data.role && data.role !== role) onRole(data.role);
        setThinking(false);
        return await handleReply(data.reply);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
        return false;
      } finally {
        setThinking(false);
      }
    },
    [business, handleReply, onRole, role],
  );

  const accept = useCallback(
    async (heard: HeardResult): Promise<boolean> => {
      if (heard.language) replyLang.current = heard.language;
      const low = !heard.transcript || (heard.confidence !== null && heard.confidence < MIN_CONFIDENCE);
      if (low) {
        failures.current += 1;
        if (failures.current >= 2 && heard.transcript) {
          // Second miss: show best guess for the buyer to fix instead of asking again.
          setEditGuess(heard.transcript);
          return false;
        }
        await say(SORRY[short()]);
        return failures.current < 2; // listen again once
      }
      failures.current = 0;
      return send(heard.transcript);
    },
    [say, send],
  );

  const listenLoop = useCallback(async () => {
    setError(null);
    try {
      // Keep the conversation hands-free: after a question (plan read-back,
      // "say it again"), listen for the answer without another tap. Max 3 rounds.
      for (let round = 0; round < 3; round++) {
        const heard = await voice.listen(choice);
        const again = await accept(heard);
        if (!again) break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Microphone error");
    }
  }, [accept, choice, voice]);

  const onMic = () => {
    if (voice.phase === "listening") return voice.stopListening();
    if (voice.phase === "speaking") voice.stopSpeaking();
    void listenLoop();
  };

  const busy = thinking || voice.phase === "transcribing";
  const status =
    voice.phase === "listening" ? "Listening… सुन रही हूँ" :
    busy ? "Thinking…" :
    voice.phase === "speaking" ? "Speaking…" : "Tap and speak";

  const lastUser = [...turns].reverse().find((t) => t.role === "user");
  const lastAssistant = [...turns].reverse().find((t) => t.role === "assistant");

  return (
    // Phones: fixed dock at the bottom (thumb reach), cards stacked above it.
    // Desktop: a side panel, mic on top and the cards below.
    <div className="fixed inset-x-0 bottom-0 z-20 flex flex-col lg:static lg:z-auto lg:flex-col-reverse lg:gap-3">
      <div className="mx-auto w-full max-w-md space-y-2 px-3 pb-2 lg:max-w-none lg:space-y-3 lg:px-0 lg:pb-0">
        {plan && <PlanCard plan={plan} role={roleCfg} busy={busy} onStart={startCalls} onCancel={() => cancelPlan()} />}

        {pendingChoice && (
          <div className="rounded-2xl bg-white p-3 shadow-lg ring-1 ring-line">
            <p className="mb-2 text-sm font-medium text-ink-2">Which {roleCfg.contact.en.toLowerCase()}? · कौन सा?</p>
            <div className="grid gap-2">
              {pendingChoice.options.map((o) => (
                <button
                  key={o.supplierId}
                  onClick={() => {
                    const c = pendingChoice;
                    setPendingChoice(null);
                    void send("", { chosenSupplierId: o.supplierId, intent: c.intent });
                  }}
                  className="h-12 rounded-xl bg-cream-2 px-3 text-left font-semibold active:scale-[0.98]"
                >
                  {o.name} <span className="font-normal text-mute">· {o.city}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {editGuess !== null && (
          <form
            className="rounded-2xl bg-white p-3 shadow-lg ring-1 ring-amber-300"
            onSubmit={(e) => {
              e.preventDefault();
              failures.current = 0;
              void send(editGuess);
            }}
          >
            <p className="mb-2 text-sm text-amber-800">I may have misheard. Fix it and confirm:</p>
            <input value={editGuess} onChange={(e) => setEditGuess(e.target.value)} className="w-full rounded-lg border border-line px-3 py-2" autoFocus />
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => { setEditGuess(null); failures.current = 0; }} className="h-10 flex-1 rounded-lg bg-cream-2">Discard</button>
              <button className="h-10 flex-1 rounded-lg bg-night font-semibold text-white">Confirm</button>
            </div>
          </form>
        )}
      </div>

      <div className="border-t border-line bg-white/95 pb-5 pt-3 backdrop-blur lg:rounded-3xl lg:border-2 lg:border-ink lg:bg-white lg:pb-6 lg:pt-5 lg:shadow-[6px_6px_0_#1a1a1a]">
        <p className="mb-3 hidden px-5 font-display text-lg font-bold lg:block">Voice assistant <span className="font-serif font-normal italic text-mute">· bolo, sun rahi hoon</span></p>
        <div className="mx-auto flex max-w-md flex-col items-center gap-2 px-4 lg:max-w-none lg:gap-3 lg:px-5">
          {(voice.interim || lastUser || lastAssistant) && (
            <div className="w-full space-y-1 text-sm">
              {(voice.phase === "listening" && voice.interim) ? (
                <p className="text-right text-mute">“{voice.interim}”</p>
              ) : lastUser ? (
                <p className="text-right text-mute">“{lastUser.text}”</p>
              ) : null}
              {lastAssistant && <p className="rounded-xl bg-lav/50 px-3 py-2 text-ink">{lastAssistant.text}</p>}
              {lastAssistant && source && source !== "choice" && <SourceNote source={source} speech={sarvam ? "Sarvam" : "browser"} />}
            </div>
          )}
          {error && <p className="w-full rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-700">{error}</p>}

          <div className="flex max-w-full gap-1.5 overflow-x-auto lg:flex-wrap lg:justify-center">
            {LANGUAGE_CHIPS.map((l) => (
              <button
                key={l.id}
                onClick={() => setChoice(l.id)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${choice === l.id ? "bg-night text-white" : "bg-cream-2 text-ink-2"}`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex w-full items-center justify-between">
            <button
              onClick={() => setTyping((v) => !v)}
              aria-label="Type instead"
              className="flex h-11 w-11 lg:invisible items-center justify-center rounded-full bg-cream-2 text-ink-2"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M20 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm-9 3h2v2h-2V8Zm0 3h2v2h-2v-2ZM8 8h2v2H8V8Zm0 3h2v2H8v-2Zm-1 2H5v-2h2v2Zm0-3H5V8h2v2Zm9 7H8v-2h8v2Zm0-4h-2v-2h2v2Zm0-3h-2V8h2v2Zm3 3h-2v-2h2v2Zm0-3h-2V8h2v2Z" /></svg>
            </button>
            <button
              onClick={onMic}
              disabled={busy}
              aria-label={voice.phase === "listening" ? "Stop listening" : "Speak a command"}
              className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-60 ${
                voice.phase === "listening" ? "bg-red-500" : "bg-cobalt"
              }`}
            >
              {voice.phase === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-40" />}
              <svg viewBox="0 0 24 24" className="relative h-9 w-9" fill="currentColor" aria-hidden>
                <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
              </svg>
            </button>
            <span className="w-11 text-center text-[10px] leading-tight text-mute lg:invisible">{sarvam ? "Sarvam" : "Browser voice"}</span>
          </div>
          <p className="text-sm text-mute">{status}</p>

          {/* Desktop always shows the text box; phones toggle it with the keyboard button. */}
          <form
            className={`${typing ? "flex" : "hidden lg:flex"} w-full gap-2`}
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim()) return;
              const t = typed;
              setTyped("");
              void send(t);
            }}
          >
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={roleCfg.example}
              className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm"
            />
            <button className="rounded-xl bg-night px-4 text-sm font-semibold text-white">Send</button>
          </form>
        </div>
      </div>
    </div>
  );
}

/** "Understood by Gemini · voice by Sarvam", or which fallback answered. */
function SourceNote({ source, speech }: { source: string; speech: string }) {
  if (source === "busy") return <p className="px-1 text-[11px] text-amber-700">⏳ Every AI model was busy: nothing was guessed · voice by {speech}</p>;
  const rules = source === "rules";
  const backup = source === "groq" || source === "mistral" || source === "kimi" || source === "claude";
  const who = rules ? "built-in rules (no AI key)" : source === "groq" ? "Groq (Gemini busy)" : source === "mistral" ? "Mistral (Gemini busy)" : source === "kimi" ? "Kimi (Gemini busy)" : source === "claude" ? "Claude (backup)" : "Gemini";
  return (
    <p className={`px-1 text-[11px] ${rules || backup ? "text-amber-700" : "text-mute"}`}>
      {rules ? "⚙️" : "🧠"} Understood by {who} · voice by {speech}
    </p>
  );
}
