"use client";

import type { Language } from "../db/schema";
import { BCP47 } from "./languages";

// Plays a call transcript aloud: Sarvam voices when available, browser
// speech otherwise. Returns a stop function.

type Turn = { speaker: "agent" | "supplier"; text: string };

export function playTranscript(turns: Turn[], language: Language, onTurn?: (i: number) => void): () => void {
  let stopped = false;
  let audio: HTMLAudioElement | null = null;

  const browserSay = (text: string, voice: "agent" | "supplier") =>
    new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      if (!synth) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = BCP47[language];
      u.pitch = voice === "agent" ? 1.15 : 0.85;
      u.onend = u.onerror = () => resolve();
      synth.speak(u);
    });

  (async () => {
    for (let i = 0; i < turns.length && !stopped; i++) {
      onTurn?.(i);
      const t = turns[i];
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t.text, language, voice: t.speaker }),
      }).catch(() => null);
      if (stopped) break;
      if (res?.ok) {
        const { audio: b64, mime } = (await res.json()) as { audio: string; mime: string };
        audio = new Audio(`data:${mime};base64,${b64}`);
        await new Promise<void>((resolve) => {
          audio!.onended = audio!.onerror = () => resolve();
          audio!.play().catch(() => resolve());
        });
      } else {
        await browserSay(t.text, t.speaker);
      }
    }
    onTurn?.(-1);
  })();

  return () => {
    stopped = true;
    audio?.pause();
    window.speechSynthesis?.cancel();
    onTurn?.(-1);
  };
}
