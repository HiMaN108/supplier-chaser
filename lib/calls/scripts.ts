import type { Language } from "../db/schema";

// What the assistant says on a supplier call, in each supported language, and
// scripted supplier replies for the simulated calls. Each line carries an
// English translation for the transcript view.

export type Line = { text: string; en: string };

export const BUYER_COMPANY = "ABC Auto Parts";

export type AgentLines = {
  greet: (po: string, qty: string, item: string) => Line;
  clarify: Line;
  partial: Line;
  readBack: (date: string, qty?: string) => Line;
  close: Line;
  human: Line;
  noted: Line;
};

const C = BUYER_COMPANY;

export const AGENT: Record<Language, AgentLines> = {
  hi: {
    greet: (po, qty, item) => ({
      text: `नमस्ते, मैं ${C} की असिस्टेंट बोल रही हूँ। PO ${po}, ${qty} ${item} के बारे में। क्या माल dispatch हो गया है?`,
      en: `Hello, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "कोई पक्की तारीख बता सकते हैं?", en: "Can you give me an exact date?" },
    partial: { text: "क्या कुछ quantity पहले भेज सकते हैं?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `तो ${q ? `${q} पीस ` : ""}${d} को, सही है?`, en: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?` }),
    close: { text: "धन्यवाद! मैं WhatsApp पर confirmation भेज रही हूँ।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "ज़रूर, हमारे purchase manager आपको वापस कॉल करेंगे। धन्यवाद।", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "ठीक है, मैंने नोट कर लिया। हम फिर से संपर्क करेंगे।", en: "Okay, I've noted it. We'll follow up again." },
  },
  ta: {
    greet: (po, qty, item) => ({
      text: `வணக்கம், நான் ${C} உதவியாளர் பேசுகிறேன். PO ${po}, ${qty} ${item} பற்றி. சரக்கு அனுப்பிவிட்டீர்களா?`,
      en: `Hello, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Have you dispatched the goods?`,
    }),
    clarify: { text: "சரியான தேதி சொல்ல முடியுமா?", en: "Can you tell me the exact date?" },
    partial: { text: "கொஞ்சம் அளவை முன்னதாக அனுப்ப முடியுமா?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `அப்படியென்றால் ${d} அன்று${q ? `, ${q} எண்ணிக்கை` : ""}, சரியா?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "நன்றி! WhatsApp-இல் உறுதிப்படுத்தல் அனுப்புகிறேன்.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "சரி, எங்கள் purchase manager உங்களை திரும்ப அழைப்பார். நன்றி.", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "சரி, குறித்துக்கொண்டேன். மீண்டும் தொடர்பு கொள்கிறோம்.", en: "Okay, I've noted it. We'll follow up again." },
  },
  gu: {
    greet: (po, qty, item) => ({
      text: `નમસ્તે, હું ${C} ની આસિસ્ટન્ટ બોલું છું. PO ${po}, ${qty} ${item} વિશે. માલ dispatch થઈ ગયો છે?`,
      en: `Hello, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "ચોક્કસ તારીખ કહી શકો?", en: "Can you tell me the exact date?" },
    partial: { text: "થોડો જથ્થો વહેલો મોકલી શકો?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `તો ${d} ના રોજ${q ? `, ${q} નંગ` : ""}, બરાબર?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "આભાર! હું WhatsApp પર confirmation મોકલું છું.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "ચોક્કસ, અમારા purchase manager તમને પાછો ફોન કરશે. આભાર.", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "ઠીક છે, મેં નોંધી લીધું. અમે ફરી સંપર્ક કરીશું.", en: "Okay, I've noted it. We'll follow up again." },
  },
  pa: {
    greet: (po, qty, item) => ({
      text: `ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ${C} ਦੀ ਅਸਿਸਟੈਂਟ ਬੋਲ ਰਹੀ ਹਾਂ। PO ${po}, ${qty} ${item} ਬਾਰੇ। ਕੀ ਮਾਲ dispatch ਹੋ ਗਿਆ ਹੈ?`,
      en: `Sat Sri Akal, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "ਕੋਈ ਪੱਕੀ ਤਾਰੀਖ ਦੱਸ ਸਕਦੇ ਹੋ?", en: "Can you give me an exact date?" },
    partial: { text: "ਕੀ ਕੁਝ ਮਾਲ ਪਹਿਲਾਂ ਭੇਜ ਸਕਦੇ ਹੋ?", en: "Can you send part of the goods earlier?" },
    readBack: (d, q) => ({ text: `ਤਾਂ ${d} ਨੂੰ${q ? `, ${q} ਪੀਸ` : ""}, ਠੀਕ ਹੈ?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "ਧੰਨਵਾਦ! ਮੈਂ WhatsApp ਤੇ confirmation ਭੇਜ ਰਹੀ ਹਾਂ।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "ਜ਼ਰੂਰ, ਸਾਡੇ purchase manager ਤੁਹਾਨੂੰ ਵਾਪਸ ਫ਼ੋਨ ਕਰਨਗੇ। ਧੰਨਵਾਦ।", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "ਠੀਕ ਹੈ, ਮੈਂ ਨੋਟ ਕਰ ਲਿਆ। ਅਸੀਂ ਫਿਰ ਸੰਪਰਕ ਕਰਾਂਗੇ।", en: "Okay, I've noted it. We'll follow up again." },
  },
  mr: {
    greet: (po, qty, item) => ({
      text: `नमस्कार, मी ${C} ची असिस्टंट बोलतेय. PO ${po}, ${qty} ${item} बद्दल. माल dispatch झाला का?`,
      en: `Hello, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "नक्की तारीख सांगू शकाल का?", en: "Can you tell me the exact date?" },
    partial: { text: "थोडा माल आधी पाठवू शकाल का?", en: "Can you send some of the goods earlier?" },
    readBack: (d, q) => ({ text: `म्हणजे ${d} ला${q ? `, ${q} नग` : ""}, बरोबर?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "धन्यवाद! मी WhatsApp वर confirmation पाठवते.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "नक्की, आमचे purchase manager तुम्हाला परत फोन करतील. धन्यवाद.", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "ठीक आहे, मी नोंद केली. आम्ही पुन्हा संपर्क करू.", en: "Okay, I've noted it. We'll follow up again." },
  },
  bn: {
    greet: (po, qty, item) => ({
      text: `নমস্কার, আমি ${C}-এর অ্যাসিস্ট্যান্ট বলছি। PO ${po}, ${qty} ${item} নিয়ে। মাল কি dispatch হয়ে গেছে?`,
      en: `Hello, I'm ${C}'s assistant, calling about PO ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "একটা নির্দিষ্ট তারিখ বলতে পারবেন?", en: "Can you tell me a specific date?" },
    partial: { text: "কিছুটা মাল কি আগে পাঠাতে পারবেন?", en: "Can you send some of the goods earlier?" },
    readBack: (d, q) => ({ text: `তাহলে ${d}${q ? `, ${q} পিস` : ""}, ঠিক তো?`, en: `So ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "ধন্যবাদ! আমি WhatsApp-এ confirmation পাঠাচ্ছি।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: "অবশ্যই, আমাদের purchase manager আপনাকে ফোন করবেন। ধন্যবাদ।", en: "Sure, our purchase manager will call you back. Thank you." },
    noted: { text: "ঠিক আছে, নোট করে নিলাম। আমরা আবার যোগাযোগ করব।", en: "Okay, I've noted it. We'll follow up again." },
  },
  en: {
    greet: (po, qty, item) => ({
      text: `Hello, this is ${C}'s assistant calling about PO ${po}, ${qty} ${item}. Has it been dispatched?`,
      en: `Hello, this is ${C}'s assistant calling about PO ${po}, ${qty} ${item}. Has it been dispatched?`,
    }),
    clarify: { text: "Could you give me an exact date?", en: "Could you give me an exact date?" },
    partial: { text: "Could you send part of the quantity earlier?", en: "Could you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?`, en: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?` }),
    close: { text: "Thank you! I'll send a confirmation on WhatsApp.", en: "Thank you! I'll send a confirmation on WhatsApp." },
    human: { text: "Of course, our purchase manager will call you back. Thank you.", en: "Of course, our purchase manager will call you back. Thank you." },
    noted: { text: "Okay, noted. We'll follow up again.", en: "Okay, noted. We'll follow up again." },
  },
};

export const SUPPLIER_YES: Record<Language, Line> = {
  hi: { text: "हाँ जी, सही है।", en: "Yes, that's right." },
  ta: { text: "ஆமாம், சரி.", en: "Yes, correct." },
  gu: { text: "હા, બરાબર.", en: "Yes, correct." },
  pa: { text: "ਹਾਂ ਜੀ, ਠੀਕ ਹੈ।", en: "Yes, that's right." },
  mr: { text: "हो, बरोबर.", en: "Yes, correct." },
  bn: { text: "হ্যাঁ, ঠিক আছে।", en: "Yes, that's right." },
  en: { text: "Yes, that's right.", en: "Yes, that's right." },
};

// ---------- Simulated supplier behaviour ----------

export type NextAgentMove = "clarify" | "partial" | "readBack" | "close" | "human" | "noted";

/** Expected outcome, used as the extraction fallback when no LLM key is set. */
export type ScenarioTruth = {
  status: "dispatched" | "confirmed" | "delayed" | "unclear";
  promised: number | "thursday" | "friday" | null; // days from today, or a weekday
  quantityReady?: number;
  reason?: string;
  needsHuman?: boolean;
  confidence: number;
};

export type Scenario =
  | { kind: "no_answer" }
  | { kind: "talk"; replies: { line: Line; next: NextAgentMove }[]; truth: ScenarioTruth };

/** Scripted supplier replies, keyed by supplier name (seed data). */
export const SCENARIOS: Record<string, Scenario> = {
  "Sharma Industries": {
    kind: "talk",
    replies: [
      { line: { text: "नमस्ते जी। अभी नहीं हुआ, स्टील late आया है, पूरा माल चार दिन बाद ही निकलेगा।", en: "Hello. Not yet, the steel came late; the full lot will go out only after four days." }, next: "partial" },
      { line: { text: "हाँ, 300 पीस परसों भेज सकता हूँ, बाकी चार दिन में।", en: "Yes, I can send 300 pieces the day after tomorrow, the rest in four days." }, next: "readBack" },
    ],
    truth: { status: "delayed", promised: 4, quantityReady: 300, reason: "Raw material (steel) arrived late", confidence: 0.9 },
  },
  "Sharma Steel Works": {
    kind: "talk",
    replies: [
      { line: { text: "ਦੇਖਦੇ ਹਾਂ ਜੀ, ਜਲਦੀ ਕਰ ਦਿਆਂਗੇ।", en: "We'll see, we'll do it soon." }, next: "clarify" },
      { line: { text: "ਚਲੋ ਜੀ, ਵੀਰਵਾਰ ਤੱਕ ਪੱਕਾ ਭੇਜ ਦਿਆਂਗੇ।", en: "Okay, we'll definitely send it by Thursday." }, next: "readBack" },
    ],
    truth: { status: "confirmed", promised: "thursday", confidence: 0.85 },
  },
  "Murugan Castings": {
    kind: "talk",
    replies: [
      { line: { text: "வணக்கம். ஆமாம், நேற்றே அனுப்பிவிட்டோம். LR நம்பர் WhatsApp-ல அனுப்புறேன்.", en: "Hello. Yes, we dispatched it yesterday. I'll send the LR number on WhatsApp." }, next: "close" },
    ],
    truth: { status: "dispatched", promised: -1, confidence: 0.95 },
  },
  "Patel Packaging": {
    kind: "talk",
    replies: [
      { line: { text: "હા, બધું તૈયાર છે, કાલે સવારે dispatch થઈ જશે.", en: "Yes, everything is ready; it will be dispatched tomorrow morning." }, next: "readBack" },
    ],
    truth: { status: "confirmed", promised: 1, confidence: 0.9 },
  },
  "Kumar Fasteners": {
    kind: "talk",
    replies: [
      { line: { text: "हाँ जी, bolts पैक हो रहे हैं, शुक्रवार को dispatch कर देंगे।", en: "Yes, the bolts are being packed; we'll dispatch on Friday." }, next: "readBack" },
    ],
    truth: { status: "confirmed", promised: "friday", confidence: 0.9 },
  },
  "Sri Lakshmi Textiles": {
    kind: "talk",
    replies: [
      { line: { text: "பார்க்கலாம் சார், சீக்கிரம் பண்ணிடலாம்.", en: "Let's see, sir, we'll do it soon." }, next: "clarify" },
      { line: { text: "இப்போ சொல்ல முடியாது சார், மில்லில் இருந்து நூல் வரணும்.", en: "Can't say right now, sir; the yarn has to come from the mill." }, next: "noted" },
    ],
    truth: { status: "unclear", promised: null, reason: "Waiting for yarn from the mill", confidence: 0.4 },
  },
  "Deshmukh Engineering": {
    kind: "talk",
    replies: [
      { line: { text: "हो, shafts तयार होत आहेत, ठरलेल्या तारखेलाच पाठवू.", en: "Yes, the shafts are being made; we'll send them on the agreed date." }, next: "close" },
    ],
    truth: { status: "confirmed", promised: null, confidence: 0.8 },
  },
  "Shah Polymers": {
    kind: "talk",
    replies: [
      { line: { text: "તમે મશીન છો? મારે માણસ સાથે વાત કરવી છે, શેઠ સાથે વાત કરાવો.", en: "Are you a machine? I want to talk to a person; put me through to your boss." }, next: "human" },
    ],
    truth: { status: "unclear", promised: null, needsHuman: true, confidence: 0.3 },
  },
  "Gill Auto Components": {
    kind: "talk",
    replies: [
      { line: { text: "ਭੱਠੀ ਦੀ ਮੁਰੰਮਤ ਚੱਲ ਰਹੀ ਹੈ ਜੀ, ਤਿੰਨ ਦਿਨ ਹੋਰ ਲੱਗਣਗੇ।", en: "The furnace is under repair; it will take three more days." }, next: "readBack" },
    ],
    truth: { status: "delayed", promised: 3, reason: "Furnace under repair", confidence: 0.9 },
  },
  "Balaji Rubber Products": { kind: "no_answer" },
  "Howrah Iron Works": {
    kind: "talk",
    replies: [
      { line: { text: "দেখছি দাদা, হয়ে যাবে।", en: "I'm on it, brother, it'll get done." }, next: "clarify" },
      { line: { text: "ঠিক আছে, পরশু পাঠিয়ে দেব।", en: "Okay, I'll send it the day after tomorrow." }, next: "readBack" },
    ],
    truth: { status: "confirmed", promised: 2, confidence: 0.85 },
  },
};

/** Fallback for suppliers without a script (e.g. imported from Excel). */
export const DEFAULT_SCENARIO: Scenario = {
  kind: "talk",
  replies: [{ line: { text: "हाँ जी, दो दिन में भेज देंगे।", en: "Yes, we'll send it in two days." }, next: "readBack" }],
  truth: { status: "confirmed", promised: 2, confidence: 0.8 },
};
