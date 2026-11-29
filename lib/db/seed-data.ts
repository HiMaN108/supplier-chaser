import type { BusinessId, ContactRole } from "../business";
import type { Language, OrderStatus, PromiseStatus } from "./schema";

/** An earlier promise. `{promised}` in a note becomes the order's current promised date. */
export type SeedPromise = { madeDaysAgo: number; promisedInDays: number; status?: PromiseStatus; note?: string; quote?: string };

// Phone numbers are fictional placeholders (+91 99999 0xxxx).
// For the real-call demo, set DEMO_SUPPLIER_PHONE in .env to override the
// phone of the first contact (Sharma Industries) with a verified teammate number.

export type SeedOrder = {
  ref: string;
  item: string;
  quantity: number;
  unit: string;
  /** Relative to the day the DB is seeded, so "due this week" always has matches. */
  dueInDays: number;
  status: OrderStatus;
  promisedInDays?: number;
  delayReason?: string;
  lastQuote?: string;
  /** Older promises, before the current one (which comes from promisedInDays). */
  history?: SeedPromise[];
};

export type SeedContact = {
  business: BusinessId;
  role: ContactRole;
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  language: Language;
  reliabilityScore: number;
  orders: SeedOrder[];
};

let n = 0;
const phone = () => `+9199999${String(++n).padStart(5, "0")}`;
const c = (x: Omit<SeedContact, "phone">): SeedContact => ({ ...x, phone: phone() });

export const SEED: SeedContact[] = [
  // ---------- 🏭 ABC Auto Parts (Pune): suppliers ----------
  c({ business: "auto", role: "supplier", name: "Sharma Industries", contactPerson: "Rajesh Sharma", city: "Pune", language: "hi", reliabilityScore: 0.62, orders: [
    { ref: "PO-4521", item: "MS Brackets (L-type)", quantity: 500, unit: "pcs", dueInDays: 2, status: "pending", history: [{ madeDaysAgo: 6, promisedInDays: -1, quote: "पाँच दिन में पक्का भेज देंगे" }] },
    { ref: "PO-4522", item: "Mounting Plates 4mm", quantity: 300, unit: "pcs", dueInDays: 4, status: "pending" },
  ] }),
  c({ business: "auto", role: "supplier", name: "Sharma Steel Works", contactPerson: "Anil Sharma", city: "Ludhiana", language: "pa", reliabilityScore: 0.81, orders: [
    { ref: "PO-4530", item: "EN8 Steel Rods 20mm", quantity: 2, unit: "tonnes", dueInDays: 3, status: "pending" },
  ] }),
  c({ business: "auto", role: "supplier", name: "Murugan Castings", contactPerson: "S. Murugan", city: "Chennai", language: "ta", reliabilityScore: 0.88, orders: [
    { ref: "PO-4533", item: "Aluminium Housings", quantity: 1200, unit: "pcs", dueInDays: 5, status: "pending" },
    { ref: "PO-4549", item: "Gearbox Covers", quantity: 600, unit: "pcs", dueInDays: 10, status: "confirmed", promisedInDays: 10 },
  ] }),
  c({ business: "auto", role: "supplier", name: "Patel Packaging", contactPerson: "Hitesh Patel", city: "Ahmedabad", language: "gu", reliabilityScore: 0.74, orders: [
    { ref: "PO-4534", item: "Blister Packs 10x10", quantity: 20000, unit: "pcs", dueInDays: 1, status: "pending" },
    { ref: "PO-4550", item: "Printed Cartons", quantity: 5000, unit: "pcs", dueInDays: 5, status: "pending" },
  ] }),
  c({ business: "auto", role: "supplier", name: "Kumar Fasteners", contactPerson: "Vikram Kumar", city: "Ludhiana", language: "hi", reliabilityScore: 0.91, orders: [
    { ref: "PO-4535", item: "M8 Hex Bolts", quantity: 10000, unit: "pcs", dueInDays: 6, status: "pending" },
    { ref: "PO-4547", item: "Spring Washers M8", quantity: 10000, unit: "pcs", dueInDays: 12, status: "dispatched", promisedInDays: -1 },
  ] }),
  c({ business: "auto", role: "supplier", name: "Sri Lakshmi Textiles", contactPerson: "K. Lakshmi", city: "Tiruppur", language: "ta", reliabilityScore: 0.69, orders: [
    { ref: "PO-4538", item: "Cotton Knit Fabric 180 GSM", quantity: 800, unit: "kg", dueInDays: 3, status: "pending", history: [{ madeDaysAgo: 7, promisedInDays: -2, quote: "ஐந்து நாளில் முடிச்சிடுவோம்" }] },
  ] }),
  c({ business: "auto", role: "supplier", name: "Deshmukh Engineering", contactPerson: "Sunil Deshmukh", city: "Pune", language: "mr", reliabilityScore: 0.85, orders: [
    { ref: "PO-4540", item: "CNC Machined Shafts", quantity: 250, unit: "pcs", dueInDays: 9, status: "confirmed", promisedInDays: 8 },
  ] }),
  c({ business: "auto", role: "supplier", name: "Shah Polymers", contactPerson: "Nirav Shah", city: "Ahmedabad", language: "gu", reliabilityScore: 0.79, orders: [
    { ref: "PO-4541", item: "HDPE Granules", quantity: 5, unit: "tonnes", dueInDays: 4, status: "pending" },
  ] }),
  c({ business: "auto", role: "supplier", name: "Gill Auto Components", contactPerson: "Harpreet Gill", city: "Ludhiana", language: "pa", reliabilityScore: 0.58, orders: [
    { ref: "PO-4544", item: "Brake Drum Castings", quantity: 400, unit: "pcs", dueInDays: -1, status: "delayed", promisedInDays: 3, delayReason: "Furnace maintenance", lastQuote: "Furnace band hai, teen din aur lagenge", history: [{ madeDaysAgo: 9, promisedInDays: -3, status: "broken", note: "slipped to {promised}", quote: "ਛੇ ਦਿਨਾਂ ਵਿੱਚ ਪੱਕਾ" }] },
  ] }),
  c({ business: "auto", role: "supplier", name: "Balaji Rubber Products", contactPerson: "R. Balaji", city: "Chennai", language: "ta", reliabilityScore: 0.83, orders: [
    { ref: "PO-4545", item: "Rubber Gaskets 50mm", quantity: 6000, unit: "pcs", dueInDays: 2, status: "pending" },
    { ref: "PO-4552", item: "O-Rings Nitrile", quantity: 15000, unit: "pcs", dueInDays: 15, status: "confirmed", promisedInDays: 14 },
  ] }),
  c({ business: "auto", role: "supplier", name: "Howrah Iron Works", contactPerson: "Subrata Ghosh", city: "Howrah", language: "bn", reliabilityScore: 0.72, orders: [
    { ref: "PO-4555", item: "Grey Iron Flywheels", quantity: 150, unit: "pcs", dueInDays: 4, status: "pending" },
  ] }),

  // ---------- 🍱 Annapurna Tiffin Service (Pune): vendors ----------
  c({ business: "tiffin", role: "supplier", name: "Mahalaxmi Sabzi Bhandar", contactPerson: "Ganesh Pawar", city: "Market Yard, Pune", language: "mr", reliabilityScore: 0.7, orders: [
    { ref: "TV-2101", item: "Tomatoes", quantity: 40, unit: "kg", dueInDays: 1, status: "pending" },
    { ref: "TV-2102", item: "Onions", quantity: 60, unit: "kg", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "supplier", name: "Shree Ganesh Rice Traders", contactPerson: "Ramesh Agarwal", city: "Gultekdi, Pune", language: "hi", reliabilityScore: 0.86, orders: [
    { ref: "TV-2105", item: "Sona Masoori Rice", quantity: 100, unit: "kg", dueInDays: 2, status: "pending" },
    { ref: "TV-2106", item: "Toor Dal", quantity: 30, unit: "kg", dueInDays: 5, status: "confirmed", promisedInDays: 4 },
  ] }),
  c({ business: "tiffin", role: "supplier", name: "Kothrud Gas Service", contactPerson: "Sanjay Jadhav", city: "Kothrud, Pune", language: "mr", reliabilityScore: 0.6, orders: [
    { ref: "TV-2108", item: "Commercial LPG Cylinders (19 kg)", quantity: 6, unit: "cylinders", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "supplier", name: "Gokul Dairy", contactPerson: "Suresh Yadav", city: "Hadapsar, Pune", language: "hi", reliabilityScore: 0.9, orders: [
    { ref: "TV-2110", item: "Fresh Paneer", quantity: 15, unit: "kg", dueInDays: 1, status: "pending" },
    { ref: "TV-2111", item: "Curd", quantity: 25, unit: "kg", dueInDays: 0, status: "dispatched", promisedInDays: 0 },
  ] }),
  c({ business: "tiffin", role: "supplier", name: "Jalaram Containers", contactPerson: "Mehul Patel", city: "Bhavani Peth, Pune", language: "gu", reliabilityScore: 0.66, orders: [
    { ref: "TV-2114", item: "3-Compartment Foil Containers", quantity: 2000, unit: "pcs", dueInDays: 3, status: "pending" },
    { ref: "TV-2115", item: "Paper Carry Bags", quantity: 1000, unit: "pcs", dueInDays: -1, status: "delayed", promisedInDays: 2, delayReason: "Printing press backlog", lastQuote: "Printing મશીન પર લાઇન છે, પરમ દિવસે પાકું", history: [{ madeDaysAgo: 4, promisedInDays: -1, status: "broken", note: "date passed; now {promised}" }] },
  ] }),

  // ---------- 🍱 Annapurna Tiffin Service: customers ----------
  c({ business: "tiffin", role: "customer", name: "Sneha Kulkarni", contactPerson: "Sneha Kulkarni", city: "Kothrud, Pune", language: "mr", reliabilityScore: 0.9, orders: [
    { ref: "TC-3101", item: "Veg lunch tiffin", quantity: 2, unit: "tiffins", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "customer", name: "Rohit Verma", contactPerson: "Rohit Verma", city: "Baner, Pune", language: "hi", reliabilityScore: 0.8, orders: [
    { ref: "TC-3102", item: "Veg lunch + dinner", quantity: 1, unit: "plan", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "customer", name: "CodeNest Labs", contactPerson: "Priya Nair", city: "Wakad, Pune", language: "en", reliabilityScore: 0.85, orders: [
    { ref: "TC-3105", item: "Office lunch tiffins", quantity: 12, unit: "tiffins", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "customer", name: "Vasudha Deshpande", contactPerson: "Vasudha Deshpande", city: "Deccan, Pune", language: "mr", reliabilityScore: 0.75, orders: [
    { ref: "TC-3107", item: "Low-oil diabetic tiffin", quantity: 1, unit: "tiffin", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "customer", name: "Amit Sharma", contactPerson: "Amit Sharma", city: "Viman Nagar, Pune", language: "hi", reliabilityScore: 0.7, orders: [
    { ref: "TC-3109", item: "Non-veg dinner tiffin", quantity: 2, unit: "tiffins", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "tiffin", role: "customer", name: "Hostel Shivneri (Boys)", contactPerson: "Kiran More", city: "Karve Nagar, Pune", language: "mr", reliabilityScore: 0.8, orders: [
    { ref: "TC-3111", item: "Veg dinner tiffins", quantity: 30, unit: "tiffins", dueInDays: 2, status: "confirmed", promisedInDays: 2 },
  ] }),

  // ---------- 🏥 Sanjeevani Clinic & Pharmacy (Kolkata): distributors ----------
  c({ business: "clinic", role: "supplier", name: "Medicare Distributors", contactPerson: "Partha Banerjee", city: "Bagree Market, Kolkata", language: "bn", reliabilityScore: 0.68, orders: [
    { ref: "RX-7101", item: "Insulin Glargine Pens (cold chain)", quantity: 30, unit: "pens", dueInDays: 2, status: "pending" },
  ] }),
  c({ business: "clinic", role: "supplier", name: "Eastern Pharma Agencies", contactPerson: "Rakesh Gupta", city: "Burrabazar, Kolkata", language: "hi", reliabilityScore: 0.87, orders: [
    { ref: "RX-7104", item: "Amoxicillin 500 mg", quantity: 50, unit: "strips", dueInDays: 1, status: "pending" },
    { ref: "RX-7105", item: "Paracetamol 650 mg", quantity: 100, unit: "strips", dueInDays: 6, status: "confirmed", promisedInDays: 5 },
  ] }),
  c({ business: "clinic", role: "supplier", name: "LifeLine Surgicals", contactPerson: "Joydeep Das", city: "Sealdah, Kolkata", language: "bn", reliabilityScore: 0.82, orders: [
    { ref: "RX-7106", item: "Nitrile Gloves (M)", quantity: 20, unit: "boxes", dueInDays: 3, status: "pending" },
  ] }),
  c({ business: "clinic", role: "supplier", name: "Oxy Care Gases", contactPerson: "Imran Ali", city: "Park Circus, Kolkata", language: "hi", reliabilityScore: 0.64, orders: [
    { ref: "RX-7108", item: "Oxygen Cylinder Refill (D-type)", quantity: 4, unit: "cylinders", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "clinic", role: "supplier", name: "Glucocheck Supplies", contactPerson: "Anita Roy", city: "Salt Lake, Kolkata", language: "en", reliabilityScore: 0.77, orders: [
    { ref: "RX-7110", item: "Glucometer Test Strips", quantity: 40, unit: "boxes", dueInDays: 4, status: "pending" },
    { ref: "RX-7111", item: "Lancets", quantity: 20, unit: "boxes", dueInDays: -2, status: "delayed", promisedInDays: 1, delayReason: "Stock stuck at the warehouse", lastQuote: "It hasn't left our warehouse yet, sorry", history: [{ madeDaysAgo: 6, promisedInDays: -3, status: "broken", note: "slipped to {promised}", quote: "Will reach you in three days" }] },
  ] }),

  // ---------- 🏥 Sanjeevani Clinic & Pharmacy: patients ----------
  c({ business: "clinic", role: "customer", name: "Rina Ghosh", contactPerson: "Rina Ghosh", city: "Behala, Kolkata", language: "bn", reliabilityScore: 0.9, orders: [
    { ref: "AP-8101", item: "Diabetes follow-up · Dr. S. Sen · 11:30 am", quantity: 1, unit: "visit", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "clinic", role: "customer", name: "Mohd. Asif", contactPerson: "Mohd. Asif", city: "Park Circus, Kolkata", language: "hi", reliabilityScore: 0.8, orders: [
    { ref: "AP-8103", item: "Fasting blood test · 8:00 am", quantity: 1, unit: "visit", dueInDays: 2, status: "pending" },
  ] }),
  c({ business: "clinic", role: "customer", name: "Debashish Mitra", contactPerson: "Debashish Mitra", city: "Jadavpur, Kolkata", language: "bn", reliabilityScore: 0.7, orders: [
    { ref: "AP-8105", item: "Post-surgery dressing · Dr. A. Bose · 5:00 pm", quantity: 1, unit: "visit", dueInDays: 1, status: "pending" },
  ] }),
  c({ business: "clinic", role: "customer", name: "Sunita Agarwal", contactPerson: "Sunita Agarwal", city: "Salt Lake, Kolkata", language: "hi", reliabilityScore: 0.85, orders: [
    { ref: "AP-8107", item: "BP check-up · Dr. S. Sen · 10:00 am", quantity: 1, unit: "visit", dueInDays: 3, status: "pending" },
  ] }),
  c({ business: "clinic", role: "customer", name: "Arjun Mehta", contactPerson: "Arjun Mehta", city: "Ballygunge, Kolkata", language: "en", reliabilityScore: 0.8, orders: [
    { ref: "AP-8109", item: "Physiotherapy session · 6:00 pm", quantity: 1, unit: "visit", dueInDays: 1, status: "pending" },
    { ref: "AP-8110", item: "Physiotherapy session · 6:00 pm", quantity: 1, unit: "visit", dueInDays: 4, status: "confirmed", promisedInDays: 4 },
  ] }),
];
