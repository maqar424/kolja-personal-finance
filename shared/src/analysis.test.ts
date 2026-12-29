import { describe, expect, it } from 'vitest';
import { analyzeMonth, type AnalysisCategory, type AnalysisExpense } from './analysis';

const cat = (
  id: number,
  name: string,
  period: 'monthly' | 'yearly',
  budgetCents: number | null,
  extra: Partial<AnalysisCategory> = {},
): AnalysisCategory => ({ id, name, period, archived: false, active: true, budgetCents, ...extra });

const budgets: AnalysisCategory[] = [
  cat(1, 'Haushalt', 'monthly', 20000, { subcategories: [{ id: 7, name: 'Süßes' }] }),
  cat(2, 'Vergnügen', 'monthly', 8000),
  cat(3, 'Urlaub', 'yearly', null),
];

let nextId = 1;
const ex = (
  categoryId: number,
  amountCents: number,
  necessity: 1 | 2 | 3,
  date: string,
  note: string | null = null,
  subcategoryId: number | null = null,
): AnalysisExpense => ({
  id: nextId++,
  categoryId,
  subcategoryId,
  amountCents,
  necessity,
  date,
  note,
});

// November 2026 test month. Total 400 €.
const november: AnalysisExpense[] = [
  ex(1, 10000, 3, '2026-11-02', 'Wocheneinkauf'),
  ex(1, 6000, 2, '2026-11-09'),
  ex(1, 2000, 1, '2026-11-12', 'Süßigkeiten', 7),
  ex(2, 3000, 1, '2026-11-14', 'Kino'),
  ex(2, 2000, 1, '2026-11-20', 'Cocktails'),
  ex(2, 1500, 2, '2026-11-21'),
  ex(2, 500, 1, '2026-11-28', 'Snack'),
  ex(2, 1000, 1, '2026-11-29', 'Zeitschrift'),
  ex(2, 1000, 1, '2026-11-30', 'App'),
  ex(3, 13000, 3, '2026-11-15', 'Zugticket'),
];
// Expense outside the month must be ignored
const decemberExpense = ex(1, 99999, 1, '2026-12-01');

const october = {
  month: '2026-10',
  expenses: [
    { amountCents: 15000, necessity: 3 as const },
    { amountCents: 5000, necessity: 1 as const },
    { amountCents: 10000, necessity: 2 as const },
  ],
};

describe('analyzeMonth (criterion 10)', () => {
  const result = analyzeMonth([...november, decemberExpense], budgets, october, {
    month: '2026-11',
    today: '2026-12-01',
  });

  it('is a completed month', () => {
    expect(result.interim).toBe(false);
    expect(result.totalCents).toBe(40000);
    expect(result.expenseCount).toBe(10);
  });

  it('rates monthly budgets', () => {
    expect(result.budgets).toEqual([
      {
        categoryId: 1,
        name: 'Haushalt',
        archived: false,
        budgetCents: 20000,
        spentCents: 18000,
        diffCents: 2000,
        kept: true,
      },
      {
        categoryId: 2,
        name: 'Vergnügen',
        archived: false,
        budgetCents: 8000,
        spentCents: 9000,
        diffCents: -1000,
        kept: false,
      },
    ]);
  });

  it('lists the other categories only with their spending', () => {
    expect(result.others).toEqual([
      { categoryId: 3, name: 'Urlaub', period: 'yearly', archived: false, spentCents: 13000 },
    ]);
  });

  it('computes necessity shares by amount and count', () => {
    // level 1: 20+30+20+5+10+10 = 95 € in 6 items; level 2: 60+15 = 75 € in 2; level 3: 100+130 = 230 € in 2
    expect(result.necessity).toEqual([
      { level: 1, amountCents: 9500, count: 6, shareByAmount: 0.2375, shareByCount: 0.6 },
      { level: 2, amountCents: 7500, count: 2, shareByAmount: 0.1875, shareByCount: 0.2 },
      { level: 3, amountCents: 23000, count: 2, shareByAmount: 0.575, shareByCount: 0.2 },
    ]);
    expect(result.unnecessaryPercent).toBe(24);
  });

  it('lists the top 5 unnecessary items, largest first', () => {
    expect(
      result.topUnnecessary.map((t) => [
        t.amountCents,
        t.note,
        t.categoryName,
        t.subcategoryName,
        t.date,
      ]),
    ).toEqual([
      [3000, 'Kino', 'Vergnügen', null, '2026-11-14'],
      [2000, 'Cocktails', 'Vergnügen', null, '2026-11-20'], // same amount: newer first
      [2000, 'Süßigkeiten', 'Haushalt', 'Süßes', '2026-11-12'],
      [1000, 'App', 'Vergnügen', null, '2026-11-30'],
      [1000, 'Zeitschrift', 'Vergnügen', null, '2026-11-29'],
    ]);
  });

  it('compares with the previous month', () => {
    expect(result.comparison).toEqual({
      prevMonth: '2026-10',
      totalCents: 40000,
      prevTotalCents: 30000,
      totalDiffCents: 10000,
      unnecessaryPercent: 24,
      prevUnnecessaryPercent: 17,
      unnecessaryDiffPoints: 7,
    });
  });

  it('writes a short, rule-based summary', () => {
    expect(result.summary).toEqual([
      'Ein Budget überzogen: Vergnügen (−10,00\u00a0€).',
      '24 % deiner Ausgaben waren nicht notwendig, 7 Punkte mehr als im Oktober.',
      'Insgesamt 400,00\u00a0€ ausgegeben, 100,00\u00a0€ mehr als im Oktober.',
    ]);
  });

  it('grades the month', () => {
    // one budget over, 24 % unnecessary -> yellow
    expect(result.grade).toBe('yellow');
  });
});

describe('analyzeMonth summaries and grades', () => {
  const opts = { month: '2026-11', today: '2026-12-10' };

  it('green: all kept, little unnecessary, less than before', () => {
    const r = analyzeMonth(
      [ex(1, 10000, 3, '2026-11-01'), ex(2, 1000, 1, '2026-11-02')],
      budgets,
      {
        month: '2026-10',
        expenses: [
          { amountCents: 10000, necessity: 1 },
          { amountCents: 30000, necessity: 3 },
        ],
      },
      opts,
    );
    expect(r.grade).toBe('green');
    expect(r.summary).toEqual([
      'Alle Budgets eingehalten.',
      '9 % deiner Ausgaben waren nicht notwendig, 16 Punkte weniger als im Oktober.',
      'Insgesamt 110,00\u00a0€ ausgegeben, 290,00\u00a0€ weniger als im Oktober.',
    ]);
  });

  it('red: two budgets over', () => {
    const r = analyzeMonth(
      [ex(1, 25000, 3, '2026-11-01'), ex(2, 9000, 3, '2026-11-02')],
      budgets,
      null,
      opts,
    );
    expect(r.grade).toBe('red');
    expect(r.summary).toEqual([
      '2 Budgets überzogen: Haushalt und Vergnügen.',
      'Keine deiner Ausgaben war „überhaupt nicht notwendig“.',
      'Insgesamt 340,00\u00a0€ ausgegeben.',
    ]);
    expect(r.comparison).toBeNull();
  });

  it('red: more than 30 % unnecessary', () => {
    const r = analyzeMonth(
      [ex(1, 3100, 1, '2026-11-01'), ex(1, 6900, 3, '2026-11-02')],
      budgets,
      null,
      opts,
    );
    expect(r.unnecessaryPercent).toBe(31);
    expect(r.grade).toBe('red');
  });

  it('handles an empty month', () => {
    const r = analyzeMonth([], budgets, null, opts);
    expect(r.totalCents).toBe(0);
    expect(r.necessity.every((n) => n.shareByAmount === 0 && n.shareByCount === 0)).toBe(true);
    expect(r.summary).toEqual([
      'Alle Budgets eingehalten.',
      'In diesem Monat gab es keine Ausgaben.',
    ]);
    expect(r.grade).toBe('green');
  });

  it('marks the running month as interim', () => {
    const r = analyzeMonth(
      [ex(1, 1000, 2, '2026-12-01')],
      budgets,
      { month: '2026-11', expenses: [{ amountCents: 1000, necessity: 2 }] },
      { month: '2026-12', today: '2026-12-01' },
    );
    expect(r.interim).toBe(true);
    expect(r.summary).toEqual([
      'Bisher sind alle Budgets im Rahmen.',
      'Keine deiner Ausgaben war „überhaupt nicht notwendig“, genauso viel wie im November.',
      'Insgesamt bisher 10,00\u00a0€ ausgegeben, genau so viel wie im November.',
    ]);
  });

  it('skips categories that did not exist and keeps archived ones with spending', () => {
    const r = analyzeMonth(
      [ex(4, 500, 2, '2026-11-03'), ex(6, 700, 2, '2026-11-04')],
      [
        cat(4, 'Alt', 'monthly', 1000, { archived: true }),
        cat(5, 'Neu', 'monthly', 1000, { active: false }),
        cat(6, 'Alt ohne Budget', 'monthly', null, { archived: true }),
        cat(8, 'Archiviert, leer', 'yearly', null, { archived: true }),
        cat(9, 'Neu im Folgejahr', 'yearly', null, { active: false }),
      ],
      null,
      opts,
    );
    expect(r.budgets.map((b) => [b.name, b.archived])).toEqual([['Alt', true]]);
    expect(r.others.map((b) => [b.name, b.spentCents])).toEqual([['Alt ohne Budget', 700]]);
  });

  it('treats monthly categories without budget like the other categories', () => {
    const r = analyzeMonth(
      [ex(10, 4000, 3, '2026-11-03'), ex(11, 9000, 1, '2026-11-04')],
      [cat(10, 'Haushalt', 'monthly', null), cat(11, 'Anschaffungen', 'monthly', null)],
      null,
      opts,
    );
    expect(r.budgets).toEqual([]);
    expect(r.others.map((b) => [b.name, b.spentCents])).toEqual([
      ['Haushalt', 4000],
      ['Anschaffungen', 9000],
    ]);
    // No budgets: the summary skips the budget sentence, the grade only looks at necessity
    expect(r.summary).toEqual([
      '69 % deiner Ausgaben waren nicht notwendig.',
      'Insgesamt 130,00\u00a0€ ausgegeben.',
    ]);
    expect(r.grade).toBe('red');
    expect(analyzeMonth([], [cat(10, 'Haushalt', 'monthly', null)], null, opts).grade).toBeNull();
  });

  it('uses singular "Punkt" for a one point difference', () => {
    const r = analyzeMonth(
      [ex(1, 1000, 1, '2026-11-01'), ex(1, 9000, 3, '2026-11-02')],
      budgets,
      {
        month: '2026-10',
        expenses: [
          { amountCents: 900, necessity: 1 },
          { amountCents: 9100, necessity: 3 },
        ],
      },
      opts,
    );
    expect(r.summary[1]).toBe(
      '10 % deiner Ausgaben waren nicht notwendig, 1 Punkt mehr als im Oktober.',
    );
  });
});
