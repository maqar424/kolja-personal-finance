import { describe, expect, it } from 'vitest';
import { LEGACY_DB_MESSAGE, openDb, runMigrations } from './db';

describe('migrations', () => {
  it('are applied once', () => {
    const db = openDb(':memory:');
    expect(runMigrations(db)).toEqual([]);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .pluck()
      .all();
    expect(tables).toEqual([
      'category',
      'category_budget',
      'dev_note',
      'expense',
      'schema_migrations',
      'settings',
      'subcategory',
    ]);
    db.close();
  });

  it('refuses a database of the old budget schema', () => {
    const db = openDb(':memory:');
    db.exec('CREATE TABLE budget (id INTEGER PRIMARY KEY)');
    expect(() => runMigrations(db)).toThrow(LEGACY_DB_MESSAGE);
    db.close();
  });

  it('enforces integer-cent and subcategory constraints', () => {
    const db = openDb(':memory:');
    db.exec(`
      INSERT INTO category (id, name, period, created_at) VALUES (1, 'A', 'monthly', 'n'), (2, 'B', 'monthly', 'n');
      INSERT INTO subcategory (id, category_id, name, created_at) VALUES (10, 1, 'A1', 'n'), (20, 2, 'B1', 'n');
    `);
    const insert = db.prepare(
      "INSERT INTO expense (category_id, subcategory_id, amount_cents, date, necessity, created_at, updated_at) VALUES (1, ?, ?, '2026-12-01', ?, 'n', 'n')",
    );
    expect(() => insert.run(null, 0, 1)).toThrow();
    expect(() => insert.run(null, 100, 4)).toThrow();
    expect(() => insert.run(null, 100, 2)).not.toThrow();
    expect(() => insert.run(10, 100, 2)).not.toThrow();
    // subcategory of another category
    expect(() => insert.run(20, 100, 2)).toThrow();

    const budget = db.prepare(
      'INSERT INTO category_budget (category_id, valid_from, amount_cents) VALUES (1, ?, ?)',
    );
    expect(() => budget.run('2026-11-01', null)).not.toThrow();
    expect(() => budget.run('2026-12-01', 0)).toThrow();
    db.close();
  });
});
