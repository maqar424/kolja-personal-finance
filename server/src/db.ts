import Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { berlinDate, periodOf, type PeriodType } from '@finanz/shared';

export type Db = Database.Database;

const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

/** Opens (or creates) the database, enables WAL and runs pending migrations. */
export function openDb(file: string, migrationsDir = MIGRATIONS_DIR): Db {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  db.pragma('busy_timeout = 5000');
  runMigrations(db, migrationsDir);
  return db;
}

export function runMigrations(db: Db, dir = MIGRATIONS_DIR): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);
  const applied = new Set(
    db.prepare('SELECT name FROM schema_migrations').pluck().all() as string[],
  );
  const files = readdirSync(dir)
    .filter((f) => /^\d+_.*\.sql$/.test(f))
    .sort();
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(dir, file), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(
        file,
        new Date().toISOString(),
      );
    })();
    ran.push(file);
  }
  return ran;
}

export interface SeedBudget {
  name: string;
  period: PeriodType;
  amountCents: number;
  color: string;
  icon: string;
}

/** Default student budget, created once on the very first start. */
export const DEFAULT_BUDGETS: readonly SeedBudget[] = [
  { name: 'Haushalt', period: 'monthly', amountCents: 20000, color: '#2e7d32', icon: '🛒' },
  { name: 'Vergnügen', period: 'monthly', amountCents: 8000, color: '#c2185b', icon: '🎉' },
  { name: 'Urlaub', period: 'yearly', amountCents: 60000, color: '#0277bd', icon: '🏖️' },
  { name: 'Klamotten', period: 'yearly', amountCents: 36000, color: '#6a1b9a', icon: '👕' },
];

/**
 * Seeds the default budgets once. A settings flag makes sure the seed does not
 * come back after the user archived all budgets.
 */
export function seedIfEmpty(db: Db, now: Date = new Date()): boolean {
  const seeded = db.prepare("SELECT value FROM settings WHERE key = 'seeded'").get();
  if (seeded) return false;
  const count = db.prepare('SELECT COUNT(*) FROM budget').pluck().get() as number;
  db.transaction(() => {
    if (count === 0) {
      const today = berlinDate(now);
      const insertBudget = db.prepare(
        `INSERT INTO budget (name, period, amount_cents, color, icon, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      const insertHistory = db.prepare(
        'INSERT INTO budget_amount_history (budget_id, valid_from, amount_cents) VALUES (?, ?, ?)',
      );
      DEFAULT_BUDGETS.forEach((b, i) => {
        const { lastInsertRowid } = insertBudget.run(
          b.name,
          b.period,
          b.amountCents,
          b.color,
          b.icon,
          i,
          now.toISOString(),
        );
        insertHistory.run(lastInsertRowid, periodOf(b.period, today).start, b.amountCents);
      });
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', ?)").run(now.toISOString());
  })();
  return count === 0;
}
