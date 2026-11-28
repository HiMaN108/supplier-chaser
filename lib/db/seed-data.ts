import type { Language, OrderStatus } from "./schema";

// Phone numbers are fictional placeholders (+91 99999 0xxxx).
// For the real-call demo, set DEMO_SUPPLIER_PHONE in .env to override the
// phone of the first Hindi supplier with a verified teammate number.
export const seedSuppliers: {
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  language: Language;
  reliabilityScore: number;
}[] = [
  { name: "Sharma Industries", contactPerson: "Rajesh Sharma", phone: "+919999900001", city: "Pune", language: "hi", reliabilityScore: 0.62 },
  { name: "Sharma Steel Works", contactPerson: "Anil Sharma", phone: "+919999900002", city: "Ludhiana", language: "pa", reliabilityScore: 0.81 },
  { name: "Murugan Castings", contactPerson: "S. Murugan", phone: "+919999900003", city: "Chennai", language: "ta", reliabilityScore: 0.88 },
  { name: "Patel Packaging", contactPerson: "Hitesh Patel", phone: "+919999900004", city: "Ahmedabad", language: "gu", reliabilityScore: 0.74 },
  { name: "Kumar Fasteners", contactPerson: "Vikram Kumar", phone: "+919999900005", city: "Ludhiana", language: "hi", reliabilityScore: 0.91 },
  { name: "Sri Lakshmi Textiles", contactPerson: "K. Lakshmi", phone: "+919999900006", city: "Tiruppur", language: "ta", reliabilityScore: 0.69 },
  { name: "Deshmukh Engineering", contactPerson: "Sunil Deshmukh", phone: "+919999900007", city: "Pune", language: "mr", reliabilityScore: 0.85 },
  { name: "Shah Polymers", contactPerson: "Nirav Shah", phone: "+919999900008", city: "Ahmedabad", language: "gu", reliabilityScore: 0.79 },
  { name: "Gill Auto Components", contactPerson: "Harpreet Gill", phone: "+919999900009", city: "Ludhiana", language: "pa", reliabilityScore: 0.58 },
  { name: "Balaji Rubber Products", contactPerson: "R. Balaji", phone: "+919999900010", city: "Chennai", language: "ta", reliabilityScore: 0.83 },
  { name: "Howrah Iron Works", contactPerson: "Subrata Ghosh", phone: "+919999900011", city: "Howrah", language: "bn", reliabilityScore: 0.72 },
];

// dueInDays is relative to the day the DB is seeded, so "due this week"
// always has matches no matter when a judge runs `docker compose up`.
export const seedOrders: {
  poNumber: string;
  supplierIndex: number;
  item: string;
  quantity: number;
  unit: string;
  dueInDays: number;
  status: OrderStatus;
  promisedInDays?: number;
  delayReason?: string;
  lastQuote?: string;
}[] = [
  { poNumber: "PO-4521", supplierIndex: 0, item: "MS Brackets (L-type)", quantity: 500, unit: "pcs", dueInDays: 2, status: "pending" },
  { poNumber: "PO-4522", supplierIndex: 0, item: "Mounting Plates 4mm", quantity: 300, unit: "pcs", dueInDays: 4, status: "pending" },
  { poNumber: "PO-4530", supplierIndex: 1, item: "EN8 Steel Rods 20mm", quantity: 2, unit: "tonnes", dueInDays: 3, status: "pending" },
  { poNumber: "PO-4533", supplierIndex: 2, item: "Aluminium Housings", quantity: 1200, unit: "pcs", dueInDays: 5, status: "pending" },
  { poNumber: "PO-4534", supplierIndex: 3, item: "Blister Packs 10x10", quantity: 20000, unit: "pcs", dueInDays: 1, status: "pending" },
  { poNumber: "PO-4535", supplierIndex: 4, item: "M8 Hex Bolts", quantity: 10000, unit: "pcs", dueInDays: 6, status: "pending" },
  { poNumber: "PO-4538", supplierIndex: 5, item: "Cotton Knit Fabric 180 GSM", quantity: 800, unit: "kg", dueInDays: 3, status: "pending" },
  { poNumber: "PO-4540", supplierIndex: 6, item: "CNC Machined Shafts", quantity: 250, unit: "pcs", dueInDays: 9, status: "confirmed", promisedInDays: 8 },
  { poNumber: "PO-4541", supplierIndex: 7, item: "HDPE Granules", quantity: 5, unit: "tonnes", dueInDays: 4, status: "pending" },
  { poNumber: "PO-4544", supplierIndex: 8, item: "Brake Drum Castings", quantity: 400, unit: "pcs", dueInDays: -1, status: "delayed", promisedInDays: 3, delayReason: "Furnace maintenance", lastQuote: "Furnace band hai, teen din aur lagenge" },
  { poNumber: "PO-4545", supplierIndex: 9, item: "Rubber Gaskets 50mm", quantity: 6000, unit: "pcs", dueInDays: 2, status: "pending" },
  { poNumber: "PO-4547", supplierIndex: 4, item: "Spring Washers M8", quantity: 10000, unit: "pcs", dueInDays: 12, status: "dispatched", promisedInDays: -1 },
  { poNumber: "PO-4549", supplierIndex: 2, item: "Gearbox Covers", quantity: 600, unit: "pcs", dueInDays: 10, status: "confirmed", promisedInDays: 10 },
  { poNumber: "PO-4550", supplierIndex: 3, item: "Printed Cartons", quantity: 5000, unit: "pcs", dueInDays: 5, status: "pending" },
  { poNumber: "PO-4555", supplierIndex: 10, item: "Grey Iron Flywheels", quantity: 150, unit: "pcs", dueInDays: 4, status: "pending" },
  { poNumber: "PO-4552", supplierIndex: 9, item: "O-Rings Nitrile", quantity: 15000, unit: "pcs", dueInDays: 15, status: "confirmed", promisedInDays: 14 },
];
