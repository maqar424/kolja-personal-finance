import { describe, expect, it } from 'vitest';
import {
  activePeriodRange,
  averageHint,
  averageSpent,
  keptCount,
  periodSummaries,
  type HistoryCategory,
} from './history';

const haushalt: HistoryCategory = {
  period: 'monthly',
  budgetHistory: [
    { validFrom: '2026-05-01', amountCents: 30000 },
    { validFrom: '2026-12-01', amountCents: 35000 },
  ],
  archivedAt: null,
};

const expenses = [
  { date: '2026-05-10', amountCents: 25000 }, // May: 250
  { date: '2026-06-03', amountCents: 20000 }, // June: 200 + 141.20 = 341.20
  { date: '2026-06-30', amountCents: 14120 },
  { date: '2026-07-01', amountCents: 29950 }, // July: 299.50
  // August: nothing
  { date: '2026-09-15', amountCents: 30000 }, // Sept: 300 exactly
  { date: '2026-10-31', amountCents: 31000 }, // Oct: 310
  { date: '2026-11-01', amountCents: 12345 }, // Nov: 123.45
  { date: '2026-12-01', amountCents: 99999 }, // Dec: running month, must not count
];

describe('periodSummaries', () => {
  const today = '2026-12-01';
  const summaries = periodSummaries(haushalt, expenses, today);

  it('lists all periods since creation up to now', () => {
    expect(summaries.map((s) => s.key)).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
  });

  it('uses the historically valid planned amount (criterion 8)', () => {
    expect(summaries.find((s) => s.key === '2026-11')?.budgetCents).toBe(30000);
    expect(summaries.find((s) => s.key === '2026-12')?.budgetCents).toBe(35000);
  });

  it('computes spent, difference and status', () => {
    expect(summaries[1]).toMatchObject({
      key: '2026-06',
      spentCents: 34120,
      diffCents: -4120,
      status: 'over',
    });
    expect(summaries[4]).toMatchObject({ key: '2026-09', diffCents: 0, status: 'kept' });
    expect(summaries[3]).toMatchObject({ key: '2026-08', spentCents: 0, diffCents: 30000 });
    expect(summaries[7]).toMatchObject({ key: '2026-12', status: 'running' });
  });

  it('counts kept periods among completed ones', () => {
    // May kept, June over, July kept, Aug kept, Sep kept, Oct over, Nov kept
    expect(keptCount(summaries)).toEqual({ kept: 5, completed: 7 });
  });

  it('respects a requested range', () => {
    const s = periodSummaries(haushalt, expenses, today, { from: '2026-09', to: '2026-10' });
    expect(s.map((x) => x.key)).toEqual(['2026-09', '2026-10']);
    const clamped = periodSummaries(haushalt, expenses, today, { from: '2020-01', to: '2030-01' });
    expect(clamped[0]?.key).toBe('2026-05');
    expect(clamped.at(-1)?.key).toBe('2026-12');
  });

  it('works across the year boundary', () => {
    const s = periodSummaries(haushalt, expenses, '2027-01-02');
    expect(s.at(-2)).toMatchObject({ key: '2026-12', status: 'over', spentCents: 99999 });
    expect(s.at(-1)).toMatchObject({ key: '2027-01', status: 'running', spentCents: 0 });
  });

  it('stops at the archive period', () => {
    const archived = { ...haushalt, archivedAt: '2026-09-14T10:00:00.000Z' };
    const s = periodSummaries(archived, expenses, today);
    expect(s.at(-1)?.key).toBe('2026-09');
    expect(s.at(-1)?.status).toBe('kept');
  });

  it('handles yearly budgets', () => {
    const urlaub: HistoryCategory = {
      period: 'yearly',
      budgetHistory: [{ validFrom: '2025-01-01', amountCents: 60000 }],
      archivedAt: null,
    };
    const s = periodSummaries(
      urlaub,
      [
        { date: '2025-07-10', amountCents: 70000 },
        { date: '2026-08-01', amountCents: 10000 },
      ],
      '2026-12-01',
    );
    expect(s).toMatchObject([
      { key: '2025', budgetCents: 60000, spentCents: 70000, diffCents: -10000, status: 'over' },
      { key: '2026', status: 'running' },
    ]);
  });
});

describe('periodSummaries without budget', () => {
  // Tracked only from May, budget of 300 € from September, removed again in November
  const category: HistoryCategory = {
    period: 'monthly',
    budgetHistory: [
      { validFrom: '2026-05-01', amountCents: null },
      { validFrom: '2026-09-01', amountCents: 30000 },
      { validFrom: '2026-11-01', amountCents: null },
    ],
    archivedAt: null,
  };
  const s = periodSummaries(category, expenses, '2026-12-01');

  it('has no budget, difference or kept status in periods without budget', () => {
    expect(s[0]).toMatchObject({
      key: '2026-05',
      budgetCents: null,
      spentCents: 25000,
      diffCents: null,
      status: 'none',
    });
    expect(s.map((x) => x.status)).toEqual([
      'none',
      'none',
      'none',
      'none',
      'kept',
      'over',
      'none',
      'running',
    ]);
  });

  it('only counts periods with a budget as kept or not', () => {
    expect(keptCount(s)).toEqual({ kept: 1, completed: 2 });
  });

  it('averages spending regardless of the budget', () => {
    expect(averageSpent(category, expenses, 3, '2026-12-01').averageCents).toBe(
      Math.round((30000 + 31000 + 12345) / 3),
    );
  });
});

describe('activePeriodRange', () => {
  it('returns null without amount history', () => {
    expect(activePeriodRange({ ...haushalt, budgetHistory: [] }, '2026-12-01')).toBeNull();
  });

  it('uses the archive date in Berlin time', () => {
    // 31 Oct 23:30 UTC = 1 Nov 00:30 in Berlin
    const r = activePeriodRange(
      { ...haushalt, archivedAt: '2026-10-31T23:30:00.000Z' },
      '2026-12-01',
    );
    expect(r).toEqual({ first: '2026-05', last: '2026-11' });
  });
});

describe('averageSpent (criterion 11)', () => {
  it('averages the last 6 completed months, excluding the running month', () => {
    // Jun..Nov: 341.20 + 299.50 + 0 + 300 + 310 + 123.45 = 1374.15 / 6 = 229.025 -> 229.03 €
    const r = averageSpent(haushalt, expenses, 6, '2026-12-01');
    expect(r.periodKeys).toEqual([
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    expect(r.periodsCounted).toBe(6);
    expect(r.averageCents).toBe(22903);
  });

  it('averages 3 months', () => {
    // Sep..Nov: 300 + 310 + 123.45 = 733.45 / 3 = 244.4833 -> 244.48 €
    expect(averageSpent(haushalt, expenses, 3, '2026-12-15').averageCents).toBe(24448);
  });

  it('does not count months before the budget was created', () => {
    // 12 requested, only May..Nov exist (7 months): 1624.15 / 7 = 232.0214 -> 232.02 €
    const r = averageSpent(haushalt, expenses, 12, '2026-12-01');
    expect(r.periodsCounted).toBe(7);
    expect(r.averageCents).toBe(23202);
  });

  it('returns null if no period is completed yet', () => {
    expect(averageSpent(haushalt, expenses, 6, '2026-05-20')).toEqual({
      averageCents: null,
      periodsCounted: 0,
      periodKeys: [],
    });
  });

  it('only counts active periods of archived budgets', () => {
    const archived = { ...haushalt, archivedAt: '2026-08-10T10:00:00.000Z' };
    // last 6 before Dec: Jun..Nov, active only until Aug: Jun, Jul, Aug
    const r = averageSpent(archived, expenses, 6, '2026-12-01');
    expect(r.periodKeys).toEqual(['2026-06', '2026-07', '2026-08']);
    expect(r.averageCents).toBe(Math.round((34120 + 29950 + 0) / 3));
  });
});

describe('averageHint', () => {
  it('only hints when the deviation exceeds 20 %', () => {
    expect(averageHint(34000, 30000)).toBeNull(); // 13 %
    expect(averageHint(36000, 30000)).toBeNull(); // exactly 20 %
    expect(averageHint(36100, 30000)).toBe(
      'Du gibst im Schnitt 361\u00a0€ aus, geplant sind 300\u00a0€.',
    );
    expect(averageHint(20000, 30000)).toBe(
      'Du gibst im Schnitt 200\u00a0€ aus, geplant sind 300\u00a0€.',
    );
    expect(averageHint(null, 30000)).toBeNull();
    expect(averageHint(36100, null)).toBeNull();
  });
});
