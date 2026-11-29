import type { OrderStatus } from "../db/schema";
import type { Intent } from "./intent";

// Deterministic intent parser. Used when ANTHROPIC_API_KEY is not set (demo
// mode) and for instant yes/no replies. Handles common Hinglish + English.

const has = (t: string, words: RegExp) => words.test(t);

const CONFIRM = /\b(haan|haa|han|ha ji|haanji|ji haan|yes|yeah|yep|ok|okay|theek hai|thik hai|shuru|start|chalo|kar do|go ahead|sure|hmm haan)\b|हाँ|हां|शुरू|ठीक/;
const CANCEL = /\b(ruko|ruk jao|nahi|nahin|na|no|cancel|stop|band karo|mat karo|rehne do|wait)\b|रुको|नहीं|बंद/;
const CALL = /\b(call|phone|fon|baat karo|follow ?up|chase|poochho|pucho|puchho|confirm karo|remind)\b|कॉल|फोन/;
const AGAIN = /\b(dobara|phir se|fir se|again|re-?call|wapas)\b|दोबारा/;
const RISK = /\b(risk|late|delay|delayed|der|atka|stuck|problem|khatre)\b|देर|रिस्क|लेट/;
const WHATSAPP = /\b(whatsapp|whats app|watsapp|message|msg)\b|व्हाट्सएप/;
const SUMMARY = /\b(summary|saransh|update|report|status batao|kya haal|overview|time saved|kitna time|samay bacha|time bacha)\b|सारांश|समय/;
const STATUS = /\b(status|kahan|kab aayega|kab tak|dispatch hua)\b/;
const THIS_WEEK = /\b(is hafte|iss hafte|this week|hafte|week)\b|हफ्ते/;
const TODAY = /\b(aaj|today)\b|आज/;
const TOMORROW = /\b(kal tak|kal ke|kal ka|kal ki|tomorrow)\b/;
const NOT_CONFIRMED = /\b(confirm nahi|not confirmed|unconfirmed|pending|bina confirm|jawab nahi)\b/;
const CUSTOMERS = /\b(customers?|grahak|patients?|mareez|marij|appointments?|subscribers?|tiffin wale)\b|ग्राहक|मरीज़|मरीज|অ্যাপয়েন্টমেন্ট|রোগী/;
const SUPPLIERS = /\b(suppliers?|vendors?|distributors?|stock|medicine|dawai|dawa|sabzi wale|maal)\b|सप्लायर|वेंडर|दवाई/;
const NOON = /\b(dopahar|noon|12 baje|bara baje)\b|दोपहर/;
const DEVANAGARI = /[ऀ-ॿ]/;
const TAMIL = /[஀-௿]/;
const GUJARATI = /[઀-૿]/;
const GURMUKHI = /[\u0A00-\u0A7F]/;
const BENGALI = /[\u0980-\u09FF]/;
const HINGLISH = /\b(haan|haa|ruko|nahi|nahin|chalo|shuru|theek|thik|karo|kar|ko|ka|ki|ke|hai|hain|nahi|batao|wale|waale|kya|kaunse|hafte|dopahar|tak|mein|bhej|dobara)\b/;

function detectLanguage(t: string): Intent["replyLanguage"] {
  if (TAMIL.test(t)) return "ta";
  if (GUJARATI.test(t)) return "gu";
  if (GURMUKHI.test(t)) return "pa";
  if (BENGALI.test(t)) return "bn";
  if (DEVANAGARI.test(t) || HINGLISH.test(t)) return "hi";
  return "en";
}

function poNumbers(t: string): string[] {
  const out = new Set<string>();
  for (const m of t.matchAll(/\b(?:po|p\.o\.|order)?\s*[-#]?\s*(\d{4})\b/gi)) out.add(`PO-${m[1]}`);
  return [...out];
}

/** Name-like word before "ko"/"se"/"ka" (e.g. "Sharma ko dobara call karo"). */
function supplierName(original: string): string | null {
  const m = original.match(/([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:ko|se|ka|ki|ke|wale)\b/);
  if (m) return m[1];
  const call = original.match(/\b(?:call|phone)\s+([A-Z][a-zA-Z]+)/);
  return call ? call[1] : null;
}

export function ruleBasedIntent(text: string): Intent {
  const original = text.trim();
  const t = original.toLowerCase();
  const words = t.split(/\s+/).filter(Boolean);
  const pos = poNumbers(t);
  const name = supplierName(original);

  const base: Intent = {
    intent: "unknown",
    dueWithinDays: null,
    statuses: null,
    supplierName: name,
    audience: has(t, CUSTOMERS) ? "customer" : has(t, SUPPLIERS) ? "supplier" : null,
    poNumbers: pos,
    reportBy: has(t, NOON) ? "12:00" : null,
    lateThresholdDays: null,
    replyLanguage: detectLanguage(original),
    confidence: 0.6,
  };

  const late = t.match(/(\d+)\s*(din|days?)\s*(se zyada|se jyada|more|late)/);
  if (late) base.lateThresholdDays = Number(late[1]);

  // Short replies: "haan", "ruko", "ok shuru karo"
  if (words.length <= 4 && !has(t, CALL)) {
    if (has(t, CANCEL)) return { ...base, intent: "cancel", confidence: 0.9 };
    if (has(t, CONFIRM)) return { ...base, intent: "confirm", confidence: 0.9 };
  }

  if (has(t, WHATSAPP)) {
    return {
      ...base,
      intent: "send_whatsapp",
      statuses: has(t, RISK) ? (["delayed", "unclear", "no_answer"] as OrderStatus[]) : null,
      confidence: 0.75,
    };
  }

  if (has(t, CALL)) {
    if (name && (has(t, AGAIN) || pos.length === 0)) {
      return { ...base, intent: "recall_supplier", confidence: 0.75 };
    }
    return {
      ...base,
      intent: "chase_orders",
      dueWithinDays: has(t, TODAY) ? 0 : has(t, TOMORROW) ? 1 : has(t, THIS_WEEK) ? 7 : null,
      statuses: has(t, NOT_CONFIRMED) ? ["pending", "unclear", "no_answer"] : has(t, RISK) ? ["delayed", "unclear", "no_answer"] : null,
      confidence: 0.8,
    };
  }

  if (has(t, RISK)) return { ...base, intent: "list_risky", confidence: 0.75 };
  if (pos.length > 0 || (has(t, STATUS) && name)) return { ...base, intent: "order_status", confidence: 0.7 };
  if (has(t, SUMMARY)) return { ...base, intent: "summary", confidence: 0.7 };
  if (has(t, CANCEL)) return { ...base, intent: "cancel", confidence: 0.7 };
  if (has(t, CONFIRM)) return { ...base, intent: "confirm", confidence: 0.7 };

  return { ...base, confidence: 0.2 };
}
