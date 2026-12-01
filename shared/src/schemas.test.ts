import { describe, expect, it } from 'vitest';
import { budgetCreateSchema, budgetUpdateSchema, expenseCreateSchema } from './schemas';

describe('expenseCreateSchema', () => {
  const valid = { budgetId: 1, amountCents: 11260, necessity: 2, date: '2026-12-01' };

  it('accepts a valid expense', () => {
    expect(expenseCreateSchema.parse(valid)).toEqual(valid);
  });

  it('requires a necessity rating (criterion 9)', () => {
    const { necessity: _n, ...withoutNecessity } = valid;
    const r = expenseCreateSchema.safeParse(withoutNecessity);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Bitte angeben, wie notwendig die Ausgabe war.');
    expect(expenseCreateSchema.safeParse({ ...valid, necessity: 0 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...valid, necessity: 4 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...valid, necessity: null }).success).toBe(false);
  });

  it('rejects non-integer, zero and negative amounts', () => {
    expect(expenseCreateSchema.safeParse({ ...valid, amountCents: 1.5 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...valid, amountCents: 0 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...valid, amountCents: -5 }).success).toBe(false);
  });

  it('rejects invalid dates and unknown fields', () => {
    expect(expenseCreateSchema.safeParse({ ...valid, date: '2026-02-30' }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...valid, foo: 1 }).success).toBe(false);
  });
});

describe('budget schemas', () => {
  it('trims the name and validates the period', () => {
    expect(
      budgetCreateSchema.parse({ name: '  Haushalt ', period: 'monthly', amountCents: 30000 }).name,
    ).toBe('Haushalt');
    expect(
      budgetCreateSchema.safeParse({ name: 'X', period: 'weekly', amountCents: 1 }).success,
    ).toBe(false);
    expect(
      budgetCreateSchema.safeParse({ name: ' ', period: 'monthly', amountCents: 1 }).success,
    ).toBe(false);
  });

  it('does not allow changing the period', () => {
    expect(budgetUpdateSchema.safeParse({ period: 'yearly' }).success).toBe(false);
    expect(budgetUpdateSchema.safeParse({ amountCents: 35000 }).success).toBe(true);
  });
});
