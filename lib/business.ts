import type { OrderStatus } from "./db/schema";

// One voice agent, several kinds of small business. Everything that differs
// between them (names, words, what the AI asks on a call, status labels)
// lives here, so the engine, the assistant and the UI stay generic.
// Client-safe: no server imports.

export const BUSINESS_IDS = ["auto", "tiffin", "clinic"] as const;
export type BusinessId = (typeof BUSINESS_IDS)[number];

export const CONTACT_ROLES = ["supplier", "customer"] as const;
export type ContactRole = (typeof CONTACT_ROLES)[number];

/** Which script family the call uses. */
export type CallVariant = "supply" | "tiffin_customer" | "patient";

type Words = { en: string; hi: string };

/** How a delay is counted for this kind of order. */
export type ImpactConfig = {
  unit: "inr" | "meals" | "patients";
  /** Multiply by days short (₹ per day of a stopped line) or not (18 patients affected). */
  perDay: boolean;
  /** "stops" (a production line) or "runs out" (stock). */
  verb: string;
  /** Supplies run out; customer bookings are just value not yet confirmed. */
  kind: "stock" | "booking";
};

export type RoleConfig = {
  impact: ImpactConfig;
  variant: CallVariant;
  /** Tab label on the dashboard. */
  tab: string;
  emoji: string;
  contact: Words; // "Supplier" / "सप्लायर"
  contacts: Words; // plural
  /** What is being chased: "order" / "orders" / "ऑर्डर". */
  items: { one: string; many: string; hi: string };
  /** Word said before the reference number on a call: "PO 4521", "order 2101". */
  ref: string;
  /** Column headers. */
  refColumn: string;
  itemColumn: string;
  dateColumn: string; // "Due → Promised"
  labels: { en: Record<OrderStatus, string>; hi: Record<OrderStatus, string> };
  /** Example voice command for this tab. */
  example: string;
  /** Goal and rules for the live-call AI (English). */
  callGoal: string;
  /** How to read the outcome of this kind of call (English, for extraction). */
  outcomeGuide: string;
};

export type Business = {
  id: BusinessId;
  name: string;
  emoji: string;
  kind: string; // "Auto-parts manufacturer"
  city: string;
  desk: string; // "Purchase desk"
  /** Who calls back when a person is needed (said on the call, code-mixed). */
  manager: string;
  /** One line for the AI system prompt. */
  about: string;
  greeting: string; // dashboard headline accent
  roles: Partial<Record<ContactRole, RoleConfig>>;
};

const SUPPLY_EN: Record<OrderStatus, string> = {
  pending: "Pending", confirmed: "Confirmed", dispatched: "Dispatched", delayed: "Delayed", unclear: "Unclear", no_answer: "No answer",
};
const SUPPLY_HI: Record<OrderStatus, string> = {
  pending: "पेंडिंग", confirmed: "कन्फ़र्म", dispatched: "डिस्पैच", delayed: "लेट", unclear: "अस्पष्ट", no_answer: "जवाब नहीं",
};

const SUPPLY_GOAL = `Goal, in order:
1. Find out whether the goods are dispatched. If not, get a firm date.
2. If the date is late or vague, ask once whether part of the quantity can go earlier, and briefly why it is late.
3. Read the date (and any partial quantity) back and get a "yes" before closing.
4. Close: thank them and say a WhatsApp confirmation is coming. Set end=true.`;

const SUPPLY_OUTCOME = `- dispatched: the goods have already left.
- confirmed: the supplier committed to a specific date that is on or before the due date.
- delayed: the committed date is after the due date, or the supplier said it is late.
- unclear: no firm date, vague promises ("dekhte hain", "jaldi", "ho jayega", "பார்க்கலாம்"), or the supplier asked for a human.
- no_answer: the supplier never spoke.
If a partial shipment is offered, put the partial quantity in quantityReady and the date for the FULL order in promisedDate.`;

export const BUSINESSES: Record<BusinessId, Business> = {
  auto: {
    id: "auto",
    name: "ABC Auto Parts",
    emoji: "🏭",
    kind: "Auto-parts factory",
    city: "Pune",
    desk: "Purchase desk",
    manager: "purchase manager",
    about: "an Indian auto-parts manufacturer. You are calling a supplier about purchase orders.",
    greeting: "Who are we chasing today?",
    roles: {
      supplier: {
        variant: "supply",
        tab: "Suppliers",
        impact: { unit: "inr", perDay: true, verb: "stops", kind: "stock" },
        emoji: "🔩",
        contact: { en: "Supplier", hi: "सप्लायर" },
        contacts: { en: "Suppliers", hi: "सप्लायर" },
        items: { one: "order", many: "orders", hi: "ऑर्डर" },
        ref: "PO",
        refColumn: "PO",
        itemColumn: "Item",
        dateColumn: "Due → Promised",
        labels: { en: SUPPLY_EN, hi: SUPPLY_HI },
        example: "chase all orders due this week",
        callGoal: SUPPLY_GOAL,
        outcomeGuide: SUPPLY_OUTCOME,
      },
    },
  },

  tiffin: {
    id: "tiffin",
    name: "Annapurna Tiffin Service",
    emoji: "🍱",
    kind: "Tiffin service · 220 meals a day",
    city: "Pune",
    desk: "Kitchen desk",
    manager: "kitchen manager",
    about: "a home-style tiffin (meal box) service in Pune that cooks about 220 lunches and dinners a day. Cooking starts at 6 am, so supplies must reach the kitchen the morning they are due.",
    greeting: "Is tomorrow’s kitchen sorted?",
    roles: {
      supplier: {
        variant: "supply",
        tab: "Vendors",
        impact: { unit: "meals", perDay: true, verb: "runs out", kind: "stock" },
        emoji: "🥬",
        contact: { en: "Vendor", hi: "वेंडर" },
        contacts: { en: "Vendors", hi: "वेंडर" },
        items: { one: "order", many: "orders", hi: "ऑर्डर" },
        ref: "order",
        refColumn: "Order",
        itemColumn: "Supply",
        dateColumn: "Needed → Promised",
        labels: { en: { ...SUPPLY_EN, dispatched: "On the way" }, hi: { ...SUPPLY_HI, dispatched: "रास्ते में" } },
        example: "kal subah ke saare vendors ko call karo",
        callGoal: `Goal, in order:
1. Confirm the supply will reach the kitchen early on the due date (cooking starts at 6 am). If not, get a firm day and time.
2. If it is late, ask once whether part of it can come first, and briefly why.
3. Read the date (and any partial quantity) back and get a "yes" before closing.
4. Close: thank them and say a WhatsApp confirmation is coming. Set end=true.`,
        outcomeGuide: SUPPLY_OUTCOME.replace("the goods have already left", "the goods are already on the way or delivered"),
      },
      customer: {
        variant: "tiffin_customer",
        tab: "Customers",
        impact: { unit: "inr", perDay: false, verb: "", kind: "booking" },
        emoji: "🍛",
        contact: { en: "Customer", hi: "ग्राहक" },
        contacts: { en: "Customers", hi: "ग्राहक" },
        items: { one: "tiffin", many: "tiffins", hi: "टिफ़िन" },
        ref: "tiffin",
        refColumn: "Ref",
        itemColumn: "Tiffin",
        dateColumn: "Meal date → Resumes",
        labels: {
          en: { pending: "Not asked", confirmed: "Confirmed", dispatched: "Delivered", delayed: "Skipping", unclear: "Unclear", no_answer: "No answer" },
          hi: { pending: "पूछा नहीं", confirmed: "कन्फ़र्म", dispatched: "डिलीवर", delayed: "स्किप", unclear: "अस्पष्ट", no_answer: "जवाब नहीं" },
        },
        example: "kal ke tiffin customers ko call karke confirm karo",
        callGoal: `You are calling a tiffin subscriber the day before delivery.
Goal, in order:
1. Confirm they want tomorrow's tiffin as listed (count and type).
2. Note any change: a different count, skipping days (get the date they want it to restart), a diet note, or a delivery-time change.
3. Read the change back and get a "yes".
4. Close warmly: thank them and say a WhatsApp confirmation is coming. Set end=true.
Never discuss prices or payments; say the kitchen manager will call about that.`,
        outcomeGuide: `- confirmed: they want the tiffin on the meal date (even with a changed count or a note; put the change in reason).
- delayed: they are skipping the meal date; promisedDate is the date the tiffin restarts, or null if they did not say.
- unclear: no clear yes or no ("shaam ko batata hoon"), or they asked for a person.
- no_answer: they never spoke.
Put any change (count, diet, timing) as a short English note in reason. quantityReady is always null.`,
      },
    },
  },

  clinic: {
    id: "clinic",
    name: "Sanjeevani Clinic & Pharmacy",
    emoji: "🏥",
    kind: "Clinic + pharmacy",
    city: "Kolkata",
    desk: "Front desk",
    manager: "clinic manager",
    about: "a small clinic with its own pharmacy in Kolkata. Running out of a medicine means patients go without it, and insulin and vaccines need a cold chain.",
    greeting: "Who needs a call today?",
    roles: {
      supplier: {
        variant: "supply",
        tab: "Medicine stock",
        impact: { unit: "patients", perDay: false, verb: "runs out", kind: "stock" },
        emoji: "💊",
        contact: { en: "Distributor", hi: "डिस्ट्रीब्यूटर" },
        contacts: { en: "Distributors", hi: "डिस्ट्रीब्यूटर" },
        items: { one: "order", many: "orders", hi: "ऑर्डर" },
        ref: "order",
        refColumn: "Order",
        itemColumn: "Medicine / item",
        dateColumn: "Needed → Promised",
        labels: { en: SUPPLY_EN, hi: SUPPLY_HI },
        example: "jo medicine stock late hai unke distributors ko call karo",
        callGoal: `${SUPPLY_GOAL}
For insulin, vaccines or anything cold-chain, also ask once that it travels in a cold box.`,
        outcomeGuide: SUPPLY_OUTCOME,
      },
      customer: {
        variant: "patient",
        tab: "Patients",
        impact: { unit: "inr", perDay: false, verb: "", kind: "booking" },
        emoji: "🩺",
        contact: { en: "Patient", hi: "मरीज़" },
        contacts: { en: "Patients", hi: "मरीज़" },
        items: { one: "appointment", many: "appointments", hi: "अपॉइंटमेंट" },
        ref: "appointment",
        refColumn: "Ref",
        itemColumn: "Appointment",
        dateColumn: "Appointment → New date",
        labels: {
          en: { pending: "Not asked", confirmed: "Confirmed", dispatched: "Visited", delayed: "Rescheduled", unclear: "Unclear", no_answer: "No answer" },
          hi: { pending: "पूछा नहीं", confirmed: "कन्फ़र्म", dispatched: "आ गए", delayed: "नई तारीख", unclear: "अस्पष्ट", no_answer: "जवाब नहीं" },
        },
        example: "is hafte ke appointment wale patients ko call karo",
        callGoal: `You are calling a patient to confirm an appointment. You are front-desk staff, not a doctor.
Goal, in order:
1. Remind them of the appointment (doctor, day, time) and ask if they can come.
2. If they cannot, ask which day suits them, and read it back.
3. Close politely and say a WhatsApp confirmation is coming. Set end=true.
Safety rules (most important):
- Never give medical advice, never comment on medicines, doses or symptoms.
- If they mention a new or worrying symptom (pain, breathlessness, bleeding, fever), say the clinic staff will call them back right away, and if it is serious to call 108 now. Set end=true.`,
        outcomeGuide: `- confirmed: they will come on the appointment date.
- delayed: they want another day; promisedDate is the new date, or null if they did not pick one.
- unclear: no clear answer, they asked for a person, or they mentioned a symptom (set needsHuman=true for symptoms).
- no_answer: they never spoke.
quantityReady is always null. Put the reason for rescheduling as a short English note in reason.`,
      },
    },
  },
};

export const DEFAULT_BUSINESS: BusinessId = "auto";

export function isBusinessId(v: unknown): v is BusinessId {
  return typeof v === "string" && (BUSINESS_IDS as readonly string[]).includes(v);
}

export function isContactRole(v: unknown): v is ContactRole {
  return typeof v === "string" && (CONTACT_ROLES as readonly string[]).includes(v);
}

/** The role config, falling back to the business's supplier side. */
export function roleConfig(business: BusinessId, role: ContactRole): RoleConfig {
  const b = BUSINESSES[business] ?? BUSINESSES[DEFAULT_BUSINESS];
  return b.roles[role] ?? b.roles.supplier!;
}

export function rolesOf(business: BusinessId): ContactRole[] {
  return CONTACT_ROLES.filter((r) => BUSINESSES[business].roles[r]);
}

/** Digits of a reference number, so "PO-4521", "4521" and "TV-4521" compare equal. */
export function refDigits(ref: string): string {
  return ref.replace(/\D/g, "");
}
