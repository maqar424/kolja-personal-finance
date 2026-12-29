import { describe, expect, it } from 'vitest';
import {
  budgetForPeriod,
  fillLevel,
  firstValidFrom,
  remainingCents,
  targetForPeriod,
  targetTodayCents,
} from './budget';

const history = [
  { validFrom: '2026-09-01', amountCents: 30000 },
  { validFrom: '2026-12-01', amountCents: 35000 },
];

describe('budgetForPeriod', () => {
  it('takes the latest amount valid at the period start', () => {
    expect(budgetForPeriod(history, '2026-09-01')).toBe(30000);
    expect(budgetForPeriod(history, '2026-11-01')).toBe(30000);
    expect(budgetForPeriod(history, '2026-12-01')).toBe(35000);
    expect(budgetForPeriod(history, '2027-05-01')).toBe(35000);
  });

  it('returns null before the category existed', () => {
    expect(budgetForPeriod(history, '2026-08-01')).toBeNull();
    expect(budgetForPeriod([], '2026-08-01')).toBeNull();
  });

  it('returns null while the budget is removed', () => {
    const withGap = [...history, { validFrom: '2027-01-01', amountCents: null }];
    expect(budgetForPeriod(withGap, '2026-12-01')).toBe(35000);
    expect(budgetForPeriod(withGap, '2027-03-01')).toBeNull();
    expect(firstValidFrom([{ validFrom: '2026-05-01', amountCents: null }])).toBe('2026-05-01');
  });

  it('is independent of the entry order', () => {
    expect(budgetForPeriod([...history].reverse(), '2026-12-01')).toBe(35000);
    expect(firstValidFrom([...history].reverse())).toBe('2026-09-01');
    expect(firstValidFrom([])).toBeNull();
  });
});

describe('remainingCents', () => {
  it('subtracts and may go negative', () => {
    expect(remainingCents(30000, 11260)).toBe(18740);
    expect(remainingCents(8000, 12120)).toBe(-4120);
  });
});

describe('targetTodayCents', () => {
  it('is the full amount on the first day', () => {
    expect(targetTodayCents(30000, 'monthly', '2026-12-01')).toBe(30000);
    expect(targetTodayCents(60000, 'yearly', '2026-01-01')).toBe(60000);
  });

  it('is one day share on the last day', () => {
    expect(targetTodayCents(31000, 'monthly', '2026-12-31')).toBe(1000);
  });

  it('scales with remaining days (30-day month)', () => {
    // 300 € × 21/30 = 210 €
    expect(targetTodayCents(30000, 'monthly', '2026-11-10')).toBe(21000);
  });

  it('rounds to whole cents', () => {
    // 200 € × 3/31 = 19.354... € -> 1935 ct
    expect(targetTodayCents(20000, 'monthly', '2026-03-29')).toBe(1935);
    // leap year: 600 € × 1/366
    expect(targetTodayCents(60000, 'yearly', '2028-12-31')).toBe(164);
  });

  it('handles periods other than the current one', () => {
    expect(targetForPeriod(30000, 'monthly', '2026-12', '2026-11-15')).toBe(30000);
    expect(targetForPeriod(30000, 'monthly', '2026-10', '2026-11-15')).toBe(0);
    expect(targetForPeriod(30000, 'monthly', '2026-11', '2026-11-10')).toBe(21000);
  });
});

describe('fillLevel', () => {
  it('rates the remaining amount against the target', () => {
    expect(fillLevel(21000, 21000)).toBe('good');
    expect(fillLevel(19000, 21000)).toBe('good');
    expect(fillLevel(15000, 21000)).toBe('warn');
    expect(fillLevel(10000, 21000)).toBe('bad');
    expect(fillLevel(0, 21000)).toBe('bad');
    expect(fillLevel(-1, 21000)).toBe('over');
    expect(fillLevel(0, 0)).toBe('good');
  });
});
