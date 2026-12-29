import { describe, expect, it } from 'vitest';
import { categoryCreateSchema, categoryUpdateSchema, expenseCreateSchema } from './schemas';

describe('expenseCreateSchema', () => {
  const valid = { categoryId: 1, amountCents: 11260, necessity: 2, date: '2026-12-01' };

  it('accepts a valid expense, with or without subcategory', () => {
    expect(expenseCreateSchema.parse(valid)).toEqual(valid);
    expect(expenseCreateSchema.parse({ ...valid, subcategoryId: 3 }).subcategoryId).toBe(3);
    expect(expenseCreateSchema.parse({ ...valid, subcategoryId: null }).subcategoryId).toBeNull();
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

describe('category schemas', () => {
  it('trims the name and validates the period', () => {
    expect(
      categoryCreateSchema.parse({ name: '  Haushalt ', period: 'monthly', budgetCents: 30000 })
        .name,
    ).toBe('Haushalt');
    expect(categoryCreateSchema.safeParse({ name: 'X', period: 'weekly' }).success).toBe(false);
    expect(categoryCreateSchema.safeParse({ name: ' ', period: 'monthly' }).success).toBe(false);
  });

  it('makes the budget optional', () => {
    expect(categoryCreateSchema.parse({ name: 'Urlaub', period: 'yearly' }).budgetCents).toBe(
      undefined,
    );
    expect(
      categoryCreateSchema.parse({ name: 'Urlaub', period: 'yearly', budgetCents: null })
        .budgetCents,
    ).toBeNull();
    expect(
      categoryCreateSchema.safeParse({ name: 'Urlaub', period: 'yearly', budgetCents: 0 }).success,
    ).toBe(false);
    expect(categoryUpdateSchema.safeParse({ budgetCents: null }).success).toBe(true);
  });

  it('does not allow changing the period', () => {
    expect(categoryUpdateSchema.safeParse({ period: 'yearly' }).success).toBe(false);
    expect(categoryUpdateSchema.safeParse({ budgetCents: 35000 }).success).toBe(true);
  });

  it('rejects duplicate subcategory names', () => {
    const r = categoryUpdateSchema.safeParse({
      subcategories: [{ id: 1, name: 'Drogerie' }, { name: ' drogerie ' }],
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('„drogerie“ steht doppelt in der Liste.');
    expect(
      categoryCreateSchema.safeParse({
        name: 'Haushalt',
        period: 'monthly',
        subcategories: [{ name: 'Drogerie' }, { name: 'Lebensmittel' }],
      }).success,
    ).toBe(true);
  });
});
