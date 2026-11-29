import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import type { BusinessId, ContactRole } from "../business";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delayed",
  "unclear",
  "no_answer",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CALL_STATES = [
  "queued",
  "dialling",
  "talking",
  "done",
  "no_answer",
  "failed",
] as const;
export type CallState = (typeof CALL_STATES)[number];

export const LANGUAGES = ["hi", "ta", "gu", "pa", "mr", "bn", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

// A "supplier" row is any contact the assistant calls: a supplier or vendor,
// or (role "customer") a tiffin customer or clinic patient.
export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  business: text("business").$type<BusinessId>().notNull().default("auto"),
  role: text("role").$type<ContactRole>().notNull().default("supplier"),
  name: text("name").notNull(),
  contactPerson: text("contact_person").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  language: text("language").$type<Language>().notNull(),
  reliabilityScore: real("reliability_score").notNull().default(0.8),
});

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  poNumber: text("po_number").notNull().unique(),
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  item: text("item").notNull(),
  quantity: integer("quantity").notNull(),
  unit: text("unit").notNull().default("pcs"),
  dueDate: text("due_date").notNull(), // ISO yyyy-mm-dd
  status: text("status").$type<OrderStatus>().notNull().default("pending"),
  promisedDate: text("promised_date"),
  delayReason: text("delay_reason"),
  lastQuote: text("last_quote"),
  // What a delay costs: what this order feeds, how long current stock lasts,
  // and what is at stake (₹ / meals / patients, per business) once it runs out.
  feeds: text("feeds"),
  stockDays: integer("stock_days"),
  impactPerDay: integer("impact_per_day"),
  updatedAt: text("updated_at").notNull(),
});

export type CallTurn = {
  speaker: "agent" | "supplier";
  text: string; // original language
  textEn?: string; // English translation
  at: string;
};

export type CallExtraction = {
  status: OrderStatus;
  promisedDate: string | null;
  quantityReady: number | null;
  reason: string | null;
  confidence: number;
  quote: string | null;
  needsHuman: boolean;
};

export const calls = sqliteTable("calls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  batchId: text("batch_id"),
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  orderIds: text("order_ids", { mode: "json" }).$type<number[]>().notNull(),
  mode: text("mode").$type<"real" | "simulated">().notNull(),
  state: text("state").$type<CallState>().notNull().default("queued"),
  attempt: integer("attempt").notNull().default(1),
  providerCallId: text("provider_call_id"),
  transcript: text("transcript", { mode: "json" })
    .$type<CallTurn[]>()
    .notNull()
    .default([]),
  extracted: text("extracted", { mode: "json" }).$type<CallExtraction>(),
  startedAt: text("started_at"),
  endedAt: text("ended_at"),
});

export const PROMISE_STATUSES = ["open", "kept", "broken", "replaced"] as const;
export type PromiseStatus = (typeof PROMISE_STATUSES)[number];

// Every date a contact commits to on a call. The assistant reads this before
// the next call ("last time you said the 28th...") and it feeds the trust score.
export const promises = sqliteTable("promises", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  callId: integer("call_id"),
  promisedDate: text("promised_date").notNull(), // ISO yyyy-mm-dd
  quantity: integer("quantity"), // partial quantity, if the promise was for part of the order
  quote: text("quote"),
  status: text("status").$type<PromiseStatus>().notNull().default("open"),
  note: text("note"), // "slipped to 3 Dec", "dispatched late"
  madeAt: text("made_at").notNull(),
  resolvedAt: text("resolved_at"),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").$type<"call_back" | "follow_up" | "whatsapp">().notNull(),
  orderId: integer("order_id").references(() => orders.id),
  note: text("note").notNull(),
  dueAt: text("due_at"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  supplierId: integer("supplier_id")
    .notNull()
    .references(() => suppliers.id),
  channel: text("channel").$type<"whatsapp">().notNull().default("whatsapp"),
  body: text("body").notNull(),
  status: text("status").$type<"sent" | "simulated" | "failed">().notNull(),
  sentAt: text("sent_at").notNull(),
});

export type Supplier = typeof suppliers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Call = typeof calls.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type PromiseRow = typeof promises.$inferSelect;
