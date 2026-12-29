// Creates a demo database with invented sample data (never real data) under
// ./data/demo, so history and monthly analysis can be tried out locally.
// Usage: npm run demo  (then open http://localhost:5173)
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { berlinDate, periodInfo, periodKeyOf, periodOf, shiftPeriodKey } from '../shared/src/index';
import {
  DEFAULT_CATEGORIES,
  insertCategoryRows,
  openDb,
  type SeedCategory,
} from '../server/src/db';

const dir = resolve('data/demo');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const db = openDb(join(dir, 'finanz.db'));

const today = berlinDate();
const now = new Date().toISOString();
const firstMonth = shiftPeriodKey('monthly', periodKeyOf('monthly', today), -7);

// Deterministic pseudo random numbers, so the demo looks the same every time.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!;

const CATEGORIES: readonly SeedCategory[] = [
  ...DEFAULT_CATEGORIES,
  {
    name: 'Vergnügen',
    period: 'monthly',
    budgetCents: 8000,
    color: '#c2185b',
    icon: '🎉',
    subcategories: ['Kino', 'Ausgehen'],
  },
];

/** Notes per subcategory name ('' = without subcategory). */
const NOTES: Record<string, string[]> = {
  Lebensmittel: ['Wocheneinkauf', 'Bäcker', 'Markt', 'Getränke'],
  Drogerie: ['Duschgel', 'Zahnpasta', 'Putzmittel'],
  Klamotten: ['Sneaker', 'Pullover', 'Jeans'],
  Technik: ['Kopfhörer', 'Ladekabel'],
  Kino: ['Kino', 'Popcorn'],
  Ausgehen: ['Cocktails', 'Konzert', 'Pizza'],
  '': ['Sonstiges', 'Geschenk', 'Zugticket', 'Museum'],
};

/** Expenses per month and typical amount in cents. */
const PROFILE: Record<string, { count: () => number; scale: number }> = {
  Haushalt: { count: () => 9, scale: 3400 },
  Vergnügen: { count: () => 5, scale: 1900 },
  Anschaffungen: { count: () => (rand() < 0.5 ? 1 : 0), scale: 6000 },
  Urlaub: { count: () => (rand() < 0.3 ? 1 : 0), scale: 9000 },
};

db.transaction(() => {
  db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', ?)").run(now);
  const categories = CATEGORIES.map((c, i) => {
    const haushalt = c.name === 'Haushalt';
    const id = insertCategoryRows(db, {
      ...c,
      // Haushalt was raised from 250 € to 300 € three months ago
      budgetCents: haushalt ? 25000 : c.budgetCents,
      sortOrder: i,
      validFrom: periodOf(c.period, `${firstMonth}-01`).start,
      createdAt: now,
    });
    if (haushalt) {
      db.prepare(
        'INSERT INTO category_budget (category_id, valid_from, amount_cents) VALUES (?, ?, ?)',
      ).run(id, `${shiftPeriodKey('monthly', firstMonth, 5)}-01`, 30000);
    }
    const subs = db
      .prepare('SELECT id, name FROM subcategory WHERE category_id = ? ORDER BY sort_order')
      .all(id) as { id: number; name: string }[];
    return { id, ...c, subs };
  });

  const insert = db.prepare(
    `INSERT INTO expense (category_id, subcategory_id, amount_cents, date, necessity, note,
       created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (let m = 0; m <= 7; m++) {
    const info = periodInfo('monthly', shiftPeriodKey('monthly', firstMonth, m));
    const lastDay = info.end < today ? info.days : Number(today.slice(8, 10));
    for (const c of categories) {
      const profile = PROFILE[c.name]!;
      const count = profile.count();
      for (let i = 0; i < count; i++) {
        const day = String(1 + Math.floor(rand() * lastDay)).padStart(2, '0');
        const necessity = c.name === 'Vergnügen' ? pick([1, 1, 2, 2, 3]) : pick([2, 3, 3, 3, 1]);
        const amount = Math.round(profile.scale * (0.4 + rand() * 1.1));
        // About a quarter of the expenses stays without subcategory
        const sub = c.subs.length && rand() > 0.25 ? pick(c.subs) : null;
        const note = pick(NOTES[sub?.name ?? '']!);
        insert.run(c.id, sub?.id ?? null, amount, `${info.key}-${day}`, necessity, note, now, now);
      }
    }
  }
})();

db.close();
console.log(`Demo-Datenbank mit erfundenen Beispieldaten angelegt: ${dir}/finanz.db`);
