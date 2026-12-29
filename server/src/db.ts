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

/** Shown when the data directory still holds a database of the old budget-only schema. */
export const LEGACY_DB_MESSAGE =
  'Die Datenbank stammt aus einer älteren Version (Budgets statt Kategorien) und kann nicht ' +
  'übernommen werden. Bitte die Datenbankdatei bzw. das Docker-Volume löschen und neu starten ' +
  '(siehe deploy/README.md).';

export function runMigrations(db: Db, dir = MIGRATIONS_DIR): string[] {
  // The schema was rebuilt from scratch when budgets became categories (no data migration).
  const legacy = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'budget'")
    .get();
  if (legacy) throw new Error(LEGACY_DB_MESSAGE);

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

export interface SeedCategory {
  name: string;
  period: PeriodType;
  /** null = no budget, only tracking. */
  budgetCents: number | null;
  color: string;
  icon: string;
  subcategories: readonly string[];
}

/** Default categories, created once on the very first start. Changeable in the app. */
export const DEFAULT_CATEGORIES: readonly SeedCategory[] = [
  {
    name: 'Haushalt',
    period: 'monthly',
    budgetCents: 20000,
    color: '#2e7d32',
    icon: '🛒',
    subcategories: ['Lebensmittel', 'Drogerie'],
  },
  {
    name: 'Anschaffungen',
    period: 'yearly',
    budgetCents: null,
    color: '#6a1b9a',
    icon: '🛍️',
    subcategories: ['Klamotten', 'Technik'],
  },
  {
    name: 'Urlaub',
    period: 'yearly',
    budgetCents: 60000,
    color: '#0277bd',
    icon: '🏖️',
    subcategories: [],
  },
];

/** Inserts a category with its first budget entry and subcategories; returns its id. */
export function insertCategoryRows(
  db: Db,
  input: {
    name: string;
    period: PeriodType;
    budgetCents: number | null;
    color: string | null;
    icon: string | null;
    sortOrder: number;
    /** First day of the first period (start of the budget history). */
    validFrom: string;
    createdAt: string;
    subcategories: readonly string[];
  },
): number {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO category (name, period, color, icon, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(input.name, input.period, input.color, input.icon, input.sortOrder, input.createdAt);
  const id = Number(lastInsertRowid);
  db.prepare(
    'INSERT INTO category_budget (category_id, valid_from, amount_cents) VALUES (?, ?, ?)',
  ).run(id, input.validFrom, input.budgetCents);
  const insertSub = db.prepare(
    'INSERT INTO subcategory (category_id, name, sort_order, created_at) VALUES (?, ?, ?, ?)',
  );
  input.subcategories.forEach((name, i) => insertSub.run(id, name, i, input.createdAt));
  return id;
}

/**
 * Seeds the default categories once. A settings flag makes sure the seed does
 * not come back after the user archived all categories.
 */
export function seedIfEmpty(db: Db, now: Date = new Date()): boolean {
  const seeded = db.prepare("SELECT value FROM settings WHERE key = 'seeded'").get();
  if (seeded) return false;
  const count = db.prepare('SELECT COUNT(*) FROM category').pluck().get() as number;
  db.transaction(() => {
    if (count === 0) {
      const today = berlinDate(now);
      DEFAULT_CATEGORIES.forEach((c, i) =>
        insertCategoryRows(db, {
          ...c,
          sortOrder: i,
          validFrom: periodOf(c.period, today).start,
          createdAt: now.toISOString(),
        }),
      );
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', ?)").run(now.toISOString());
  })();
  return count === 0;
}
