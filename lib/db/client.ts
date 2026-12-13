import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";
import { rollForward } from "./roll";
import { todayISO } from "../dates";

export type DB = BetterSQLite3Database<typeof schema>;

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), ".data", "supplier-chaser.db");
const MIGRATIONS_DIR = path.join(process.cwd(), "drizzle");

// Reuse one connection across hot reloads in dev.
const globalForDb = globalThis as unknown as { __db?: DB; __rolledOn?: string };

function init(): DB {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const sqlite = new Database(DB_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  seedIfEmpty(db);
  return db;
}

export function getDb(): DB {
  if (!globalForDb.__db) globalForDb.__db = init();
  // Once per day (Indian time): keep the demo dates current. A string compare otherwise.
  const today = todayISO();
  if (globalForDb.__rolledOn !== today) {
    globalForDb.__rolledOn = today;
    rollForward(globalForDb.__db, today);
  }
  return globalForDb.__db;
}
