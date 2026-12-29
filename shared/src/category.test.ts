import { describe, expect, it } from 'vitest';
import { duplicateName, sameName, subcategoryTotals } from './category';

describe('names', () => {
  it('compares names ignoring case and surrounding spaces', () => {
    expect(sameName(' Drogerie', 'drogerie ')).toBe(true);
    expect(sameName('Süßes', 'SÜSSES')).toBe(false);
    expect(sameName('Ärzte', 'ärzte')).toBe(true);
  });

  it('finds duplicate names', () => {
    expect(duplicateName(['Drogerie', 'Lebensmittel'])).toBeNull();
    expect(duplicateName(['Drogerie', 'Lebensmittel', 'DROGERIE'])).toBe('DROGERIE');
  });
});

describe('subcategoryTotals', () => {
  const subs = [
    { id: 1, name: 'Lebensmittel' },
    { id: 2, name: 'Drogerie' },
    { id: 3, name: 'Putzmittel' },
  ];

  it('sums per subcategory, largest first, without subcategory last', () => {
    const totals = subcategoryTotals(
      [
        { subcategoryId: 2, amountCents: 500 },
        { subcategoryId: null, amountCents: 9000 },
        { subcategoryId: 1, amountCents: 3000 },
        { subcategoryId: 2, amountCents: 800 },
        { subcategoryId: 1, amountCents: 1200 },
      ],
      subs,
    );
    expect(totals).toEqual([
      { subcategoryId: 1, name: 'Lebensmittel', spentCents: 4200, count: 2 },
      { subcategoryId: 2, name: 'Drogerie', spentCents: 1300, count: 2 },
      { subcategoryId: null, name: null, spentCents: 9000, count: 1 },
    ]);
  });

  it('is empty without expenses', () => {
    expect(subcategoryTotals([], subs)).toEqual([]);
  });
});
