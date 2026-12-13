import { sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "./schema";
import { addDays, diffDays, formatDate, todayISO } from "../dates";

type DB = BetterSQLite3Database<typeof schema>;

// The demo world is anchored to the day it was seeded: "due in 2 days", "promised
// 3 days ago". Left alone for a week, every date would slide into the past and
// almost every order would look late. So on the first request of a new day,
// every order and promise date moves forward by the days that passed. Statuses,
// promise history and call outcomes stay as they are; only the calendar moves.
// Calls, tasks and messages keep their real times: they are what actually happened.

const META = sql`CREATE TABLE IF NOT EXISTS demo_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`;

function getAnchor(db: DB): string | null {
  db.run(META);
  return db.get<{ value: string } | undefined>(sql`SELECT value FROM demo_meta WHERE key = 'anchor_day'`)?.value ?? null;
}

/** The day the demo dates were written for. Called by every (re)seed. */
export function setAnchor(db: Pick<DB, "run">, day = todayISO()) {
  db.run(META);
  db.run(sql`INSERT INTO demo_meta (key, value) VALUES ('anchor_day', ${day}) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "slipped to 16 Dec" → "slipped to 18 Dec": dates written into promise notes move too. */
export function shiftNoteDates(note: string, days: number, near: string): string {
  return note.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (whole, d: string, mon: string) => {
    // Pick the year that puts the date closest to the anchor day (notes are about recent weeks).
    const year = Number(near.slice(0, 4));
    const candidates = [year - 1, year, year + 1].map((y) => `${y}-${String(MONTHS.indexOf(mon) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`);
    const iso = candidates.sort((a, b) => Math.abs(diffDays(a, near)) - Math.abs(diffDays(b, near)))[0];
    return Number.isNaN(new Date(iso).getTime()) ? whole : formatDate(addDays(iso, days));
  });
}

/** Moves the demo calendar up to today. Returns how many days it moved (0 most of the time). */
export function rollForward(db: DB, today = todayISO()): number {
  const anchor = getAnchor(db);
  if (!anchor) {
    // A database from before this existed: its dates were written for an unknown day,
    // so take today as the anchor and move nothing.
    setAnchor(db, today);
    return 0;
  }
  const days = diffDays(today, anchor);
  if (days <= 0) return 0;

  const shift = `+${days} days`;
  db.transaction((tx) => {
    tx.run(sql`UPDATE orders SET due_date = date(due_date, ${shift}), promised_date = date(promised_date, ${shift})`);
    tx.run(sql`UPDATE promises SET promised_date = date(promised_date, ${shift}),
      made_at = strftime('%Y-%m-%dT%H:%M:%fZ', made_at, ${shift}),
      resolved_at = strftime('%Y-%m-%dT%H:%M:%fZ', resolved_at, ${shift})`);
    const notes = tx.all<{ id: number; note: string }>(sql`SELECT id, note FROM promises WHERE note IS NOT NULL`);
    for (const n of notes) {
      const moved = shiftNoteDates(n.note, days, anchor);
      if (moved !== n.note) tx.run(sql`UPDATE promises SET note = ${moved} WHERE id = ${n.id}`);
    }
    setAnchor(tx, today);
  });
  console.log(`[demo] moved the demo calendar forward ${days} day${days === 1 ? "" : "s"} (${anchor} → ${today})`);
  return days;
}
