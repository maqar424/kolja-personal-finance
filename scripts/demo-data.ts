// Creates a demo database with invented sample data (never real data) under
// ./data/demo, so history and monthly analysis can be tried out locally.
// Usage: npm run demo  (then open http://localhost:5173)
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { berlinDate, periodInfo, periodKeyOf, periodOf, shiftPeriodKey } from '../shared/src/index';
import { DEFAULT_BUDGETS, openDb } from '../server/src/db';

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

const NOTES: Record<string, string[]> = {
  Haushalt: ['Wocheneinkauf', 'Drogerie', 'Bäcker', 'Markt', 'Putzmittel', 'Getränke'],
  Vergnügen: ['Kino', 'Konzert', 'Cocktails', 'Pizza', 'Spieleabend', 'Streaming'],
  Urlaub: ['Zugticket', 'Hostel', 'Museum'],
  Klamotten: ['Sneaker', 'Pullover', 'Jeans'],
};

db.transaction(() => {
  db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', ?)").run(now);
  const ids = DEFAULT_BUDGETS.map((b, i) => {
    const amount = b.name === 'Haushalt' ? 30000 : b.amountCents;
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO budget (name, period, amount_cents, color, icon, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(b.name, b.period, amount, b.color, b.icon, i, now);
    const start = periodOf(b.period, `${firstMonth}-01`).start;
    db.prepare(
      'INSERT INTO budget_amount_history (budget_id, valid_from, amount_cents) VALUES (?, ?, ?)',
    ).run(lastInsertRowid, start, b.name === 'Haushalt' ? 25000 : b.amountCents);
    if (b.name === 'Haushalt') {
      // Raised from 250 € to 300 € three months ago
      db.prepare(
        'INSERT INTO budget_amount_history (budget_id, valid_from, amount_cents) VALUES (?, ?, ?)',
      ).run(lastInsertRowid, `${shiftPeriodKey('monthly', firstMonth, 5)}-01`, 30000);
    }
    return { id: Number(lastInsertRowid), ...b };
  });

  const insert = db.prepare(
    `INSERT INTO expense (budget_id, amount_cents, date, necessity, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (let m = 0; m <= 7; m++) {
    const info = periodInfo('monthly', shiftPeriodKey('monthly', firstMonth, m));
    const lastDay = info.end < today ? info.days : Number(today.slice(8, 10));
    for (const b of ids) {
      const count = b.period === 'monthly' ? (b.name === 'Haushalt' ? 9 : 5) : rand() < 0.3 ? 1 : 0;
      const scale = b.name === 'Haushalt' ? 3400 : b.name === 'Vergnügen' ? 1900 : 9000;
      for (let i = 0; i < count; i++) {
        const day = String(1 + Math.floor(rand() * lastDay)).padStart(2, '0');
        const necessity = b.name === 'Vergnügen' ? pick([1, 1, 2, 2, 3]) : pick([2, 3, 3, 3, 1]);
        const amount = Math.round(scale * (0.4 + rand() * 1.1));
        insert.run(b.id, amount, `${info.key}-${day}`, necessity, pick(NOTES[b.name]!), now, now);
      }
    }
  }
})();

db.close();
console.log(`Demo-Datenbank mit erfundenen Beispieldaten angelegt: ${dir}/finanz.db`);
