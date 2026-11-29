import type { Language, Order } from "../db/schema";
import { formatDate } from "../dates";
import { BUSINESSES, roleConfig, type BusinessId, type CallVariant, type ContactRole } from "../business";

// What the assistant says on a supplier call, in each supported language, and
// scripted supplier replies for the simulated calls. Each line carries an
// English translation for the transcript view.

export type Line = { text: string; en: string };

/** Who is calling and how they refer to things on this call. */
export type CallCtx = { company: string; ref: string; manager: string; variant: CallVariant };
export type GreetArgs = { refs: string; qty: string; item: string; unit: string; due: string };

export type AgentLines = {
  greet: (g: GreetArgs) => Line;
  clarify: Line;
  partial: Line;
  readBack: (date: string, qty?: string) => Line;
  close: Line;
  human: Line;
  noted: Line;
  /** Brings up a broken promise (supplier calls only). */
  reminder?: (date: string) => Line;
};

const SUPPLY: Record<Language, (c: CallCtx) => AgentLines> = {
  hi: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `नमस्ते, मैं ${c.company} की असिस्टेंट बोल रही हूँ। ${c.ref} ${po}, ${qty} ${item} के बारे में। क्या माल dispatch हो गया है?`,
      en: `Hello, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "कोई पक्की तारीख बता सकते हैं?", en: "Can you give me an exact date?" },
    partial: { text: "क्या कुछ quantity पहले भेज सकते हैं?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `तो ${q ? `${q} पीस ` : ""}${d} को, सही है?`, en: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?` }),
    close: { text: "धन्यवाद! मैं WhatsApp पर confirmation भेज रही हूँ।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `ज़रूर, हमारे ${c.manager} आपको वापस कॉल करेंगे। धन्यवाद।`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "ठीक है, मैंने नोट कर लिया। हम फिर से संपर्क करेंगे।", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `पिछली बार आपने ${d} का वादा किया था, वो पूरा नहीं हुआ।`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  ta: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `வணக்கம், நான் ${c.company} உதவியாளர் பேசுகிறேன். ${c.ref} ${po}, ${qty} ${item} பற்றி. சரக்கு அனுப்பிவிட்டீர்களா?`,
      en: `Hello, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Have you dispatched the goods?`,
    }),
    clarify: { text: "சரியான தேதி சொல்ல முடியுமா?", en: "Can you tell me the exact date?" },
    partial: { text: "கொஞ்சம் அளவை முன்னதாக அனுப்ப முடியுமா?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `அப்படியென்றால் ${d} அன்று${q ? `, ${q} எண்ணிக்கை` : ""}, சரியா?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "நன்றி! WhatsApp-இல் உறுதிப்படுத்தல் அனுப்புகிறேன்.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `சரி, எங்கள் ${c.manager} உங்களை திரும்ப அழைப்பார். நன்றி.`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "சரி, குறித்துக்கொண்டேன். மீண்டும் தொடர்பு கொள்கிறோம்.", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `கடந்த முறை ${d} என்று உறுதி சொன்னீர்கள், அது நடக்கவில்லை.`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  gu: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `નમસ્તે, હું ${c.company} ની આસિસ્ટન્ટ બોલું છું. ${c.ref} ${po}, ${qty} ${item} વિશે. માલ dispatch થઈ ગયો છે?`,
      en: `Hello, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "ચોક્કસ તારીખ કહી શકો?", en: "Can you tell me the exact date?" },
    partial: { text: "થોડો જથ્થો વહેલો મોકલી શકો?", en: "Can you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `તો ${d} ના રોજ${q ? `, ${q} નંગ` : ""}, બરાબર?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "આભાર! હું WhatsApp પર confirmation મોકલું છું.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `ચોક્કસ, અમારા ${c.manager} તમને પાછો ફોન કરશે. આભાર.`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "ઠીક છે, મેં નોંધી લીધું. અમે ફરી સંપર્ક કરીશું.", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `ગયા વખતે તમે ${d} નું પ્રોમિસ આપ્યું હતું, એ પૂરું ન થયું.`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  pa: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ${c.company} ਦੀ ਅਸਿਸਟੈਂਟ ਬੋਲ ਰਹੀ ਹਾਂ। ${c.ref} ${po}, ${qty} ${item} ਬਾਰੇ। ਕੀ ਮਾਲ dispatch ਹੋ ਗਿਆ ਹੈ?`,
      en: `Sat Sri Akal, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "ਕੋਈ ਪੱਕੀ ਤਾਰੀਖ ਦੱਸ ਸਕਦੇ ਹੋ?", en: "Can you give me an exact date?" },
    partial: { text: "ਕੀ ਕੁਝ ਮਾਲ ਪਹਿਲਾਂ ਭੇਜ ਸਕਦੇ ਹੋ?", en: "Can you send part of the goods earlier?" },
    readBack: (d, q) => ({ text: `ਤਾਂ ${d} ਨੂੰ${q ? `, ${q} ਪੀਸ` : ""}, ਠੀਕ ਹੈ?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "ਧੰਨਵਾਦ! ਮੈਂ WhatsApp ਤੇ confirmation ਭੇਜ ਰਹੀ ਹਾਂ।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `ਜ਼ਰੂਰ, ਸਾਡੇ ${c.manager} ਤੁਹਾਨੂੰ ਵਾਪਸ ਫ਼ੋਨ ਕਰਨਗੇ। ਧੰਨਵਾਦ।`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "ਠੀਕ ਹੈ, ਮੈਂ ਨੋਟ ਕਰ ਲਿਆ। ਅਸੀਂ ਫਿਰ ਸੰਪਰਕ ਕਰਾਂਗੇ।", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `ਪਿਛਲੀ ਵਾਰ ਤੁਸੀਂ ${d} ਦਾ ਵਾਅਦਾ ਕੀਤਾ ਸੀ, ਉਹ ਪੂਰਾ ਨਹੀਂ ਹੋਇਆ।`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  mr: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `नमस्कार, मी ${c.company} ची असिस्टंट बोलतेय. ${c.ref} ${po}, ${qty} ${item} बद्दल. माल dispatch झाला का?`,
      en: `Hello, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "नक्की तारीख सांगू शकाल का?", en: "Can you tell me the exact date?" },
    partial: { text: "थोडा माल आधी पाठवू शकाल का?", en: "Can you send some of the goods earlier?" },
    readBack: (d, q) => ({ text: `म्हणजे ${d} ला${q ? `, ${q} नग` : ""}, बरोबर?`, en: `So on ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "धन्यवाद! मी WhatsApp वर confirmation पाठवते.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `नक्की, आमचे ${c.manager} तुम्हाला परत फोन करतील. धन्यवाद.`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "ठीक आहे, मी नोंद केली. आम्ही पुन्हा संपर्क करू.", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `मागच्या वेळी तुम्ही ${d} चं promise दिलं होतं, ते पूर्ण झालं नाही.`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  bn: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `নমস্কার, আমি ${c.company}-এর অ্যাসিস্ট্যান্ট বলছি। ${c.ref} ${po}, ${qty} ${item} নিয়ে। মাল কি dispatch হয়ে গেছে?`,
      en: `Hello, I'm ${c.company}'s assistant, calling about ${c.ref} ${po}, ${qty} ${item}. Has the material been dispatched?`,
    }),
    clarify: { text: "একটা নির্দিষ্ট তারিখ বলতে পারবেন?", en: "Can you tell me a specific date?" },
    partial: { text: "কিছুটা মাল কি আগে পাঠাতে পারবেন?", en: "Can you send some of the goods earlier?" },
    readBack: (d, q) => ({ text: `তাহলে ${d}${q ? `, ${q} পিস` : ""}, ঠিক তো?`, en: `So ${d}${q ? `, ${q} pieces` : ""}, correct?` }),
    close: { text: "ধন্যবাদ! আমি WhatsApp-এ confirmation পাঠাচ্ছি।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `অবশ্যই, আমাদের ${c.manager} আপনাকে ফোন করবেন। ধন্যবাদ।`, en: `Sure, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "ঠিক আছে, নোট করে নিলাম। আমরা আবার যোগাযোগ করব।", en: "Okay, I've noted it. We'll follow up again." },
    reminder: (d) => ({ text: `গতবার আপনি ${d} কথা দিয়েছিলেন, সেটা হয়নি।`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
  en: (c) => ({
    greet: ({ refs: po, qty, item }) => ({
      text: `Hello, this is ${c.company}'s assistant calling about ${c.ref} ${po}, ${qty} ${item}. Has it been dispatched?`,
      en: `Hello, this is ${c.company}'s assistant calling about ${c.ref} ${po}, ${qty} ${item}. Has it been dispatched?`,
    }),
    clarify: { text: "Could you give me an exact date?", en: "Could you give me an exact date?" },
    partial: { text: "Could you send part of the quantity earlier?", en: "Could you send part of the quantity earlier?" },
    readBack: (d, q) => ({ text: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?`, en: `So ${q ? `${q} pieces ` : ""}on ${d}, correct?` }),
    close: { text: "Thank you! I'll send a confirmation on WhatsApp.", en: "Thank you! I'll send a confirmation on WhatsApp." },
    human: { text: `Of course, our ${c.manager} will call you back. Thank you.`, en: `Of course, our ${c.manager} will call you back. Thank you.` },
    noted: { text: "Okay, noted. We'll follow up again.", en: "Okay, noted. We'll follow up again." },
    reminder: (d) => ({ text: `Last time you promised ${d}, and that didn't happen.`, en: `Last time you promised ${d}, and that didn't happen.` }),
  }),
};

// ---------- Customer calls (tiffin subscribers, clinic patients) ----------

const TIFFIN: Partial<Record<Language, (c: CallCtx) => AgentLines>> = {
  hi: (c) => ({
    greet: ({ qty, item, due }) => ({
      text: `नमस्ते, मैं ${c.company} से बोल रही हूँ। ${due} के लिए आपके ${qty} ${item} confirm कर दूँ?`,
      en: `Hello, this is ${c.company}. Shall I confirm your ${qty} ${item} for ${due}?`,
    }),
    clarify: { text: "तो फिर किस तारीख से tiffin शुरू करें?", en: "Then from which date should we restart the tiffin?" },
    partial: { text: "कोई और बदलाव, जैसे कम तेल या अलग टाइम?", en: "Any other change, like less oil or a different time?" },
    readBack: (d) => ({ text: `ठीक है, तो ${d} से फिर शुरू, सही है?`, en: `Okay, so it restarts on ${d}, correct?` }),
    close: { text: "धन्यवाद! WhatsApp पर confirmation भेज रही हूँ।", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `ज़रूर, हमारे ${c.manager} आपको कॉल करेंगे। धन्यवाद।`, en: `Sure, our ${c.manager} will call you. Thank you.` },
    noted: { text: "ठीक है, शाम को फिर से पूछ लेंगे। धन्यवाद।", en: "Okay, we'll check with you again this evening. Thank you." },
  }),
  mr: (c) => ({
    greet: ({ qty, item, due }) => ({
      text: `नमस्कार, मी ${c.company} मधून बोलतेय. ${due} साठी तुमचे ${qty} ${item} confirm करू का?`,
      en: `Hello, this is ${c.company}. Shall I confirm your ${qty} ${item} for ${due}?`,
    }),
    clarify: { text: "मग कोणत्या तारखेपासून tiffin पुन्हा सुरू करू?", en: "Then from which date should we restart the tiffin?" },
    partial: { text: "अजून काही बदल, जसे कमी तेल किंवा वेगळी वेळ?", en: "Any other change, like less oil or a different time?" },
    readBack: (d) => ({ text: `बरं, म्हणजे ${d} पासून पुन्हा सुरू, बरोबर?`, en: `Okay, so it restarts on ${d}, correct?` }),
    close: { text: "धन्यवाद! WhatsApp वर confirmation पाठवते.", en: "Thank you! I'm sending a confirmation on WhatsApp." },
    human: { text: `नक्की, आमचे ${c.manager} तुम्हाला फोन करतील. धन्यवाद.`, en: `Sure, our ${c.manager} will call you. Thank you.` },
    noted: { text: "ठीक आहे, संध्याकाळी पुन्हा विचारू. धन्यवाद.", en: "Okay, we'll check with you again this evening. Thank you." },
  }),
  en: (c) => ({
    greet: ({ qty, item, due }) => ({
      text: `Hello, this is ${c.company}. Shall I confirm your ${qty} ${item} for ${due}?`,
      en: `Hello, this is ${c.company}. Shall I confirm your ${qty} ${item} for ${due}?`,
    }),
    clarify: { text: "No problem. From which date should we restart?", en: "No problem. From which date should we restart?" },
    partial: { text: "Any other change, like less oil or a different time?", en: "Any other change, like less oil or a different time?" },
    readBack: (d) => ({ text: `Okay, so it restarts on ${d}, correct?`, en: `Okay, so it restarts on ${d}, correct?` }),
    close: { text: "Thank you! I'll send a confirmation on WhatsApp.", en: "Thank you! I'll send a confirmation on WhatsApp." },
    human: { text: `Of course, our ${c.manager} will call you. Thank you.`, en: `Of course, our ${c.manager} will call you. Thank you.` },
    noted: { text: "Okay, we'll check with you again this evening. Thank you.", en: "Okay, we'll check with you again this evening. Thank you." },
  }),
};

const PATIENT: Partial<Record<Language, (c: CallCtx) => AgentLines>> = {
  hi: (c) => ({
    greet: ({ item, due }) => ({
      text: `नमस्ते, मैं ${c.company} से बोल रही हूँ। ${due} को आपका appointment है: ${item}। क्या आप आ पाएँगे?`,
      en: `Hello, this is ${c.company}. You have an appointment on ${due}: ${item}. Will you be able to come?`,
    }),
    clarify: { text: "कोई बात नहीं। कौन सा दिन आपके लिए ठीक रहेगा?", en: "No problem. Which day would suit you?" },
    partial: { text: "कोई बात नहीं। कौन सा दिन आपके लिए ठीक रहेगा?", en: "No problem. Which day would suit you?" },
    readBack: (d) => ({ text: `तो नया appointment ${d} को, सही है?`, en: `So the new appointment is on ${d}, correct?` }),
    close: { text: "धन्यवाद! WhatsApp पर confirmation भेज रही हूँ। अपना ख्याल रखिए।", en: "Thank you! I'm sending a confirmation on WhatsApp. Take care." },
    human: { text: "हमारे clinic staff अभी आपको वापस कॉल करेंगे। तकलीफ़ ज़्यादा हो तो तुरंत 108 पर कॉल करें।", en: "Our clinic staff will call you back right away. If it is serious, please call 108 now." },
    noted: { text: "ठीक है, हम आपको फिर से कॉल करेंगे। धन्यवाद।", en: "Okay, we'll call you again. Thank you." },
  }),
  bn: (c) => ({
    greet: ({ item, due }) => ({
      text: `নমস্কার, আমি ${c.company} থেকে বলছি। ${due} তারিখে আপনার appointment আছে: ${item}। আপনি কি আসতে পারবেন?`,
      en: `Hello, this is ${c.company}. You have an appointment on ${due}: ${item}. Will you be able to come?`,
    }),
    clarify: { text: "কোনো অসুবিধা নেই। কোন দিনটা আপনার সুবিধা হবে?", en: "No problem. Which day would suit you?" },
    partial: { text: "কোনো অসুবিধা নেই। কোন দিনটা আপনার সুবিধা হবে?", en: "No problem. Which day would suit you?" },
    readBack: (d) => ({ text: `তাহলে নতুন appointment ${d}, ঠিক তো?`, en: `So the new appointment is on ${d}, correct?` }),
    close: { text: "ধন্যবাদ! WhatsApp-এ confirmation পাঠাচ্ছি। ভালো থাকবেন।", en: "Thank you! I'm sending a confirmation on WhatsApp. Take care." },
    human: { text: "আমাদের clinic staff এখনই আপনাকে ফোন করবেন। সমস্যা গুরুতর হলে এখনই 108-এ ফোন করুন।", en: "Our clinic staff will call you back right away. If it is serious, please call 108 now." },
    noted: { text: "ঠিক আছে, আমরা আবার ফোন করব। ধন্যবাদ।", en: "Okay, we'll call you again. Thank you." },
  }),
  en: (c) => ({
    greet: ({ item, due }) => ({
      text: `Hello, this is ${c.company}. You have an appointment on ${due}: ${item}. Will you be able to come?`,
      en: `Hello, this is ${c.company}. You have an appointment on ${due}: ${item}. Will you be able to come?`,
    }),
    clarify: { text: "No problem. Which day would suit you?", en: "No problem. Which day would suit you?" },
    partial: { text: "No problem. Which day would suit you?", en: "No problem. Which day would suit you?" },
    readBack: (d) => ({ text: `So the new appointment is on ${d}, correct?`, en: `So the new appointment is on ${d}, correct?` }),
    close: { text: "Thank you! I'll send a confirmation on WhatsApp. Take care.", en: "Thank you! I'll send a confirmation on WhatsApp. Take care." },
    human: { text: "Our clinic staff will call you back right away. If it is serious, please call 108 now.", en: "Our clinic staff will call you back right away. If it is serious, please call 108 now." },
    noted: { text: "Okay, we'll call you again. Thank you.", en: "Okay, we'll call you again. Thank you." },
  }),
};

/** Greeting plus, when a promise was broken, a polite reminder of it. */
export function greetingWithMemory(agent: AgentLines, g: GreetArgs, brokenDate: string | null): Line {
  const greet = agent.greet(g);
  if (!brokenDate || !agent.reminder) return greet;
  const r = agent.reminder(formatDate(brokenDate));
  return { text: `${greet.text} ${r.text}`, en: `${greet.en} ${r.en}` };
}

/** What the assistant says, for this contact's business, role and language. */
export function agentLines(language: Language, ctx: CallCtx): AgentLines {
  if (ctx.variant === "supply") return SUPPLY[language](ctx);
  const set = ctx.variant === "patient" ? PATIENT : TIFFIN;
  return (set[language] ?? set.en!)(ctx);
}

export function callCtx(contact: { business: BusinessId; role: ContactRole }): CallCtx {
  const r = roleConfig(contact.business, contact.role);
  const b = BUSINESSES[contact.business];
  return { company: b.name, ref: r.ref, manager: b.manager, variant: r.variant };
}

/** Greeting details for the orders on one call. */
export function greetArgs(callOrders: Pick<Order, "poNumber" | "quantity" | "unit" | "item" | "dueDate">[]): GreetArgs {
  const first = callOrders[0];
  const qty = first.quantity.toLocaleString("en-IN");
  return {
    refs: callOrders.map((o) => o.poNumber.replace(/^[A-Z]+-/, "")).join(", "),
    // "40 kg Tomatoes", but "500 MS Brackets" (pieces go without a unit).
    qty: ["pcs", "plan", "visit", "tiffin", "tiffins"].includes(first.unit) ? qty : `${qty} ${first.unit}`,
    item: first.item,
    unit: first.unit,
    due: formatDate(first.dueDate),
  };
}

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
  promised: number | "thursday" | "friday" | "due" | null; // days from today, a weekday, or the order's own date
  quantityReady?: number;
  /** When the partial quantity goes (days from today, default 2). */
  partialInDays?: number;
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

// ---------- 🍱 Annapurna Tiffin Service ----------

const TIFFIN_SCENARIOS: Record<string, Scenario> = {
  "Mahalaxmi Sabzi Bhandar": {
    kind: "talk",
    replies: [{ line: { text: "हो, टोमॅटो आणि कांदे दोन्ही उद्या सकाळी साडेपाचला पोहोचतील.", en: "Yes, both the tomatoes and onions will reach tomorrow at 5:30 am." }, next: "readBack" }],
    truth: { status: "confirmed", promised: 1, confidence: 0.9 },
  },
  "Shree Ganesh Rice Traders": {
    kind: "talk",
    replies: [{ line: { text: "हाँ जी, चावल कल ही भेज देंगे, सुबह तक पहुँच जाएगा।", en: "Yes, we'll send the rice tomorrow itself; it will reach by morning." }, next: "readBack" }],
    truth: { status: "confirmed", promised: 1, confidence: 0.9 },
  },
  "Kothrud Gas Service": {
    kind: "talk",
    replies: [
      { line: { text: "सिलेंडरचा तुटवडा आहे, प्लांटमधून गाडी आली नाही. परवा मिळेल.", en: "There's a cylinder shortage; the truck hasn't come from the plant. You'll get them the day after tomorrow." }, next: "partial" },
      { line: { text: "दोन सिलेंडर उद्या सकाळी देतो, बाकी परवा.", en: "I'll give two cylinders tomorrow morning, the rest the day after." }, next: "readBack" },
    ],
    truth: { status: "delayed", promised: 2, quantityReady: 2, partialInDays: 1, reason: "Cylinder shortage at the bottling plant", confidence: 0.9 },
  },
  "Gokul Dairy": {
    kind: "talk",
    replies: [{ line: { text: "पनीर सुबह पाँच बजे वाली गाड़ी में आ जाएगा, चिंता मत करो।", en: "The paneer will come on the 5 am van, don't worry." }, next: "readBack" }],
    truth: { status: "confirmed", promised: 1, confidence: 0.9 },
  },
  "Jalaram Containers": {
    kind: "talk",
    replies: [
      { line: { text: "જોઈએ છીએ, થઈ જશે.", en: "We'll see, it'll get done." }, next: "clarify" },
      { line: { text: "ગુરુવારે મોકલી દઈશું.", en: "We'll send it on Thursday." }, next: "readBack" },
    ],
    truth: { status: "confirmed", promised: "thursday", confidence: 0.8 },
  },
  "Sneha Kulkarni": {
    kind: "talk",
    replies: [{ line: { text: "हो, दोन्ही tiffin पाठवा. फक्त एकामध्ये कमी तिखट.", en: "Yes, send both tiffins. Just make one less spicy." }, next: "close" }],
    truth: { status: "confirmed", promised: "due", reason: "One tiffin less spicy", confidence: 0.9 },
  },
  "Rohit Verma": {
    kind: "talk",
    replies: [{ line: { text: "नहीं, मैं गुरुवार तक बाहर हूँ, शुक्रवार से भेजना।", en: "No, I'm out of town till Thursday; send it from Friday." }, next: "readBack" }],
    truth: { status: "delayed", promised: "friday", reason: "Out of town till Thursday", confidence: 0.9 },
  },
  "CodeNest Labs": {
    kind: "talk",
    replies: [{ line: { text: "Yes please, but make it 15 tomorrow, we have a team lunch.", en: "Yes please, but make it 15 tomorrow, we have a team lunch." }, next: "close" }],
    truth: { status: "confirmed", promised: "due", reason: "Increase to 15 tiffins for a team lunch", confidence: 0.9 },
  },
  "Vasudha Deshpande": { kind: "no_answer" },
  "Amit Sharma": {
    kind: "talk",
    replies: [{ line: { text: "अभी पक्का नहीं पता, शाम को बताता हूँ।", en: "Not sure yet, I'll tell you in the evening." }, next: "noted" }],
    truth: { status: "unclear", promised: null, reason: "Will confirm in the evening", confidence: 0.4 },
  },
  "Hostel Shivneri (Boys)": {
    kind: "talk",
    replies: [{ line: { text: "हो, तीस tiffin नक्की पाठवा.", en: "Yes, definitely send thirty tiffins." }, next: "close" }],
    truth: { status: "confirmed", promised: "due", confidence: 0.9 },
  },
};

// ---------- 🏥 Sanjeevani Clinic & Pharmacy ----------

const CLINIC_SCENARIOS: Record<string, Scenario> = {
  "Medicare Distributors": {
    kind: "talk",
    replies: [
      { line: { text: "আমাদের cold chain-এর গাড়ি খারাপ হয়ে গেছে, তিন দিন লাগবে।", en: "Our cold-chain van has broken down; it will take three days." }, next: "partial" },
      { line: { text: "কাল দশটা pen cold box-এ পাঠাতে পারি।", en: "I can send ten pens in a cold box tomorrow." }, next: "readBack" },
    ],
    truth: { status: "delayed", promised: 3, quantityReady: 10, partialInDays: 1, reason: "Cold-chain van broke down", confidence: 0.9 },
  },
  "Eastern Pharma Agencies": {
    kind: "talk",
    replies: [{ line: { text: "हाँ जी, amoxicillin आज शाम को निकल जाएगा, कल सुबह पहुँच जाएगा।", en: "Yes, the amoxicillin leaves this evening and will reach tomorrow morning." }, next: "readBack" }],
    truth: { status: "confirmed", promised: 1, confidence: 0.9 },
  },
  "LifeLine Surgicals": {
    kind: "talk",
    replies: [{ line: { text: "হ্যাঁ, gloves গতকালই পাঠিয়ে দিয়েছি।", en: "Yes, we sent the gloves yesterday itself." }, next: "close" }],
    truth: { status: "dispatched", promised: -1, confidence: 0.95 },
  },
  "Oxy Care Gases": {
    kind: "talk",
    replies: [{ line: { text: "ये सब फ़ोन पे नहीं होगा, अपने मालिक से बात कराओ।", en: "This can't be sorted on the phone; let me talk to your owner." }, next: "human" }],
    truth: { status: "unclear", promised: null, needsHuman: true, confidence: 0.3 },
  },
  "Glucocheck Supplies": {
    kind: "talk",
    replies: [
      { line: { text: "Let me check with the warehouse and get back.", en: "Let me check with the warehouse and get back." }, next: "clarify" },
      { line: { text: "I really can't say today, sorry.", en: "I really can't say today, sorry." }, next: "noted" },
    ],
    truth: { status: "unclear", promised: null, reason: "Checking stock with the warehouse", confidence: 0.4 },
  },
  "Rina Ghosh": {
    kind: "talk",
    replies: [{ line: { text: "হ্যাঁ, আমি আসব।", en: "Yes, I'll come." }, next: "close" }],
    truth: { status: "confirmed", promised: "due", confidence: 0.95 },
  },
  "Mohd. Asif": {
    kind: "talk",
    replies: [{ line: { text: "उस दिन नहीं हो पाएगा, शुक्रवार को आ सकता हूँ।", en: "That day won't work; I can come on Friday." }, next: "readBack" }],
    truth: { status: "delayed", promised: "friday", reason: "Not free on the appointment day", confidence: 0.9 },
  },
  "Debashish Mitra": { kind: "no_answer" },
  "Sunita Agarwal": {
    kind: "talk",
    replies: [{ line: { text: "आ जाऊँगी, पर कल रात से सीने में थोड़ा दर्द है।", en: "I'll come, but I've had a little chest pain since last night." }, next: "human" }],
    truth: { status: "unclear", promised: null, needsHuman: true, reason: "Reported chest pain: staff to call back now", confidence: 0.9 },
  },
  "Arjun Mehta": {
    kind: "talk",
    replies: [{ line: { text: "Yes, 6 pm works. See you then.", en: "Yes, 6 pm works. See you then." }, next: "close" }],
    truth: { status: "confirmed", promised: "due", confidence: 0.95 },
  },
};

Object.assign(SCENARIOS, TIFFIN_SCENARIOS, CLINIC_SCENARIOS);

/** Fallback for suppliers without a script (e.g. imported from Excel). */
export const DEFAULT_SCENARIO: Scenario = {
  kind: "talk",
  replies: [{ line: { text: "हाँ जी, दो दिन में भेज देंगे।", en: "Yes, we'll send it in two days." }, next: "readBack" }],
  truth: { status: "confirmed", promised: 2, confidence: 0.8 },
};
