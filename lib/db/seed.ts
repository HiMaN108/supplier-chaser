import { count, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { seedOrders, seedSuppliers } from "./seed-data";
import { addDays, todayISO } from "../dates";

type DB = BetterSQLite3Database<typeof schema>;

export function seedIfEmpty(db: DB) {
  const [{ n }] = db.select({ n: count() }).from(schema.suppliers).all();
  if (n > 0) return;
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

    const supplierIds = seedSuppliers.map((s, i) => {
      const phone = i === 0 && demoPhone ? demoPhone : s.phone;
      const row = tx
        .insert(schema.suppliers)
        .values({ ...s, phone })
        .returning({ id: schema.suppliers.id })
        .get();
      return row.id;
    });

    for (const o of seedOrders) {
      tx.insert(schema.orders)
        .values({
          poNumber: o.poNumber,
          supplierId: supplierIds[o.supplierIndex],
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
}
