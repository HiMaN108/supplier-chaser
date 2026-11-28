"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/db/schema";
import { BCP47, recognitionLocale, type LanguageChoice } from "@/lib/voice/languages";

export type HeardResult = {
  transcript: string;
  /** 0-1 when the recogniser reports it; null when unknown (Sarvam). */
  confidence: number | null;
  language: Language | null;
  engine: "sarvam" | "browser";
};

export type VoicePhase = "idle" | "listening" | "transcribing" | "speaking";

// Minimal Web Speech API typings (not in TS's DOM lib).
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SILENCE_MS = 1400; // stop recording after this much quiet once speech started
const MAX_RECORD_MS = 15000;
const NO_SPEECH_MS = 6000;

export function useVoice(opts: { sarvam: boolean }) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [interim, setInterim] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const supported = typeof window !== "undefined" && (Boolean(navigator.mediaDevices?.getUserMedia) || Boolean(getRecognitionCtor()));

  // ---------- Listening ----------

  const listenSarvam = useCallback(async (choice: LanguageChoice): Promise<HeardResult | null> => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    // Simple voice-activity detection so the buyer doesn't have to tap "stop".
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);

    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    });

    let heardSpeech = false;
    let lastLoud = performance.now();
    const started = performance.now();
    const stop = () => recorder.state !== "inactive" && recorder.stop();
    stopRef.current = stop;

    const tick = () => {
      if (recorder.state === "inactive") return;
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (rms > 0.04) {
        heardSpeech = true;
        lastLoud = now;
      }
      if ((heardSpeech && now - lastLoud > SILENCE_MS) || now - started > MAX_RECORD_MS || (!heardSpeech && now - started > NO_SPEECH_MS)) {
        stop();
        return;
      }
      requestAnimationFrame(tick);
    };

    recorder.start();
    setPhase("listening");
    requestAnimationFrame(tick);

    const blob = await done;
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
    stopRef.current = null;

    if (!heardSpeech || blob.size < 2000) return { transcript: "", confidence: 0, language: null, engine: "sarvam" };

    setPhase("transcribing");
    const form = new FormData();
    form.append("audio", blob, "speech.webm");
    form.append("language", choice);
    const res = await fetch("/api/voice/stt", { method: "POST", body: form });
    if (res.status === 501) return null; // key not set: caller falls back to browser
    if (!res.ok) {
      // A service failure is not "I didn't hear you": surface it so it can be fixed.
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(`Speech service error (${res.status}): ${body.error ?? "please try again or type instead"}`);
    }
    const data = (await res.json()) as { transcript: string; language: Language | null };
    return { transcript: data.transcript, confidence: null, language: data.language, engine: "sarvam" };
  }, []);

  const listenBrowser = useCallback((choice: LanguageChoice): Promise<HeardResult> => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return Promise.reject(new Error("Speech recognition is not supported in this browser. Use Chrome, or type instead."));
    return new Promise((resolve, reject) => {
      const rec = new Ctor();
      rec.lang = recognitionLocale(choice);
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      let finalText = "";
      let confidence: number | null = null;
      rec.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          text += r[0].transcript;
          if (r.isFinal) {
            finalText = text;
            confidence = r[0].confidence || null;
          }
        }
        setInterim(text);
      };
      rec.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return;
        reject(new Error(e.error === "not-allowed" ? "Microphone permission denied" : `Speech error: ${e.error}`));
      };
      rec.onend = () => {
        stopRef.current = null;
        resolve({ transcript: finalText.trim(), confidence: finalText ? confidence : 0, language: null, engine: "browser" });
      };
      stopRef.current = () => rec.stop();
      rec.start();
      setPhase("listening");
    });
  }, []);

  const listen = useCallback(
    async (choice: LanguageChoice): Promise<HeardResult> => {
      setInterim("");
      stopSpeaking();
      try {
        if (opts.sarvam && typeof navigator.mediaDevices?.getUserMedia === "function") {
          const r = await listenSarvam(choice);
          if (r) return r;
        }
        return await listenBrowser(choice);
      } finally {
        setPhase("idle");
      }
    },
    [opts.sarvam, listenSarvam, listenBrowser],
  );

  const stopListening = useCallback(() => stopRef.current?.(), []);

  // ---------- Speaking ----------

  function stopSpeaking() {
    audioRef.current?.pause();
    audioRef.current = null;
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }

  const speakBrowser = useCallback((text: string, language: Language) => {
    return new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      if (!synth) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = BCP47[language];
      const voice = synth.getVoices().find((v) => v.lang === u.lang) ?? synth.getVoices().find((v) => v.lang.startsWith(language));
      if (voice) u.voice = voice;
      u.rate = 1.02;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      synth.speak(u);
    });
  }, []);

  const speak = useCallback(
    async (text: string, language: Language) => {
      stopSpeaking();
      setPhase("speaking");
      try {
        if (opts.sarvam) {
          const res = await fetch("/api/voice/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, language }),
          });
          if (res.ok) {
            const { audio, mime } = (await res.json()) as { audio: string; mime: string };
            const el = new Audio(`data:${mime};base64,${audio}`);
            audioRef.current = el;
            await new Promise<void>((resolve) => {
              el.onended = () => resolve();
              el.onerror = () => resolve();
              el.play().catch(() => resolve());
            });
            return;
          }
        }
        await speakBrowser(text, language);
      } finally {
        setPhase("idle");
      }
    },
    [opts.sarvam, speakBrowser],
  );

  useEffect(() => () => stopSpeaking(), []);

  return { phase, interim, supported, listen, stopListening, speak, stopSpeaking };
}
