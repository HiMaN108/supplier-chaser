import { count, eq, isNotNull, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { SEED } from "./seed-data";
import { addDays, formatDate, todayISO } from "../dates";
import { setAnchor } from "./roll";

type DB = BetterSQLite3Database<typeof schema>;

export function seedIfEmpty(db: DB) {
  const [{ n }] = db.select({ n: count() }).from(schema.suppliers).all();
  // Databases made before the tiffin/clinic businesses, promise history, impact data or the
  // Kar Industries / Maurya Fasteners renames existed are re-seeded once.
  const [{ m }] = db.select({ m: count() }).from(schema.suppliers).where(eq(schema.suppliers.business, "tiffin")).all();
  const [{ p }] = db.select({ p: count() }).from(schema.promises).all();
  const [{ q }] = db.select({ q: count() }).from(schema.orders).where(isNotNull(schema.orders.impactPerDay)).all();
  const [{ k }] = db.select({ k: count() }).from(schema.suppliers).where(eq(schema.suppliers.name, "Maurya Fasteners")).all();
  if (n > 0 && m > 0 && p > 0 && q > 0 && k > 0) return;
  resetAndSeed(db);
}

export function resetAndSeed(db: DB) {
  const today = todayISO();
  const now = new Date().toISOString();
  const demoPhone = process.env.DEMO_SUPPLIER_PHONE?.trim().replace(/^\+91x+$/i, "") || undefined;

  db.transaction((tx) => {
    tx.delete(schema.promises).run();
    tx.delete(schema.messages).run();
    tx.delete(schema.tasks).run();
    tx.delete(schema.calls).run();
    tx.delete(schema.orders).run();
    tx.delete(schema.suppliers).run();
    // Restart ids at 1 so demo links (/orders/1) stay stable across resets.
    tx.run(sql`DELETE FROM sqlite_sequence`);
    // The dates below are written for today; rollForward() keeps them current after that.
    setAnchor(tx, today);

    SEED.forEach(({ orders, ...contact }, i) => {
      const phone = i === 0 && demoPhone ? demoPhone : contact.phone;
      const { id } = tx.insert(schema.suppliers).values({ ...contact, phone }).returning({ id: schema.suppliers.id }).get();
      for (const o of orders) {
        const promised = o.promisedInDays !== undefined ? addDays(today, o.promisedInDays) : null;
        const { id: orderId } = tx.insert(schema.orders)
          .values({
            poNumber: o.ref,
            supplierId: id,
            item: o.item,
            quantity: o.quantity,
            unit: o.unit,
            dueDate: addDays(today, o.dueInDays),
            status: o.status,
            promisedDate: o.promisedInDays !== undefined ? addDays(today, o.promisedInDays) : null,
            delayReason: o.delayReason ?? null,
            lastQuote: o.lastQuote ?? null,
            feeds: o.feeds ?? null,
            stockDays: o.stockDays ?? null,
            impactPerDay: o.impactPerDay ?? null,
            updatedAt: now,
          })
          .returning({ id: schema.orders.id })
          .get();

        // Promise history: older promises first, then the current one.
        const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
        for (const h of o.history ?? []) {
          tx.insert(schema.promises)
            .values({
              orderId,
              supplierId: id,
              promisedDate: addDays(today, h.promisedInDays),
              quote: h.quote ?? null,
              status: h.status ?? "open",
              note: h.note?.replace("{promised}", formatDate(promised)) ?? null,
              madeAt: ago(h.madeDaysAgo),
              resolvedAt: h.status && h.status !== "open" ? ago(Math.max(0, h.madeDaysAgo - 3)) : null,
            })
            .run();
        }
        if (promised) {
          const kept = o.status === "dispatched";
          tx.insert(schema.promises)
            .values({ orderId, supplierId: id, promisedDate: promised, quote: o.lastQuote ?? null, status: kept ? "kept" : "open", madeAt: ago(kept ? 5 : 1), resolvedAt: kept ? ago(1) : null })
            .run();
        }
      }
    });
  });
}
