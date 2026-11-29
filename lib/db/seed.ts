import { count, eq, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { SEED } from "./seed-data";
import { addDays, todayISO } from "../dates";

type DB = BetterSQLite3Database<typeof schema>;

export function seedIfEmpty(db: DB) {
  const [{ n }] = db.select({ n: count() }).from(schema.suppliers).all();
  // Databases made before the tiffin and clinic businesses existed are re-seeded once.
  const [{ m }] = db.select({ m: count() }).from(schema.suppliers).where(eq(schema.suppliers.business, "tiffin")).all();
  if (n > 0 && m > 0) return;
  resetAndSeed(db);
}

export function resetAndSeed(db: DB) {
  const today = todayISO();
  const now = new Date().toISOString();
  const demoPhone = process.env.DEMO_SUPPLIER_PHONE?.trim().replace(/^\+91x+$/i, "") || undefined;

  db.transaction((tx) => {
    tx.delete(schema.messages).run();
    tx.delete(schema.tasks).run();
    tx.delete(schema.calls).run();
    tx.delete(schema.orders).run();
    tx.delete(schema.suppliers).run();
    // Restart ids at 1 so demo links (/orders/1) stay stable across resets.
    tx.run(sql`DELETE FROM sqlite_sequence`);

    SEED.forEach(({ orders, ...contact }, i) => {
      const phone = i === 0 && demoPhone ? demoPhone : contact.phone;
      const { id } = tx.insert(schema.suppliers).values({ ...contact, phone }).returning({ id: schema.suppliers.id }).get();
      for (const o of orders) {
        tx.insert(schema.orders)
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
            updatedAt: now,
          })
          .run();
      }
    });
  });
}
