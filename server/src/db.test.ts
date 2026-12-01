import { describe, expect, it } from 'vitest';
import { openDb, runMigrations } from './db';

describe('migrations', () => {
  it('are applied once', () => {
    const db = openDb(':memory:');
    expect(runMigrations(db)).toEqual([]);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .pluck()
      .all();
    expect(tables).toEqual([
      'budget',
      'budget_amount_history',
      'dev_note',
      'expense',
      'schema_migrations',
      'settings',
    ]);
    db.close();
  });

  it('enforces integer-cent constraints', () => {
    const db = openDb(':memory:');
    db.prepare(
      "INSERT INTO budget (name, period, amount_cents, created_at) VALUES ('X', 'monthly', 100, 'now')",
    ).run();
    const insert = db.prepare(
      "INSERT INTO expense (budget_id, amount_cents, date, necessity, created_at, updated_at) VALUES (1, ?, '2026-12-01', ?, 'n', 'n')",
    );
    expect(() => insert.run(0, 1)).toThrow();
    expect(() => insert.run(100, 4)).toThrow();
    expect(() => insert.run(100, 2)).not.toThrow();
    db.close();
  });
});
