import type {
  AnalysisDto,
  AveragesDto,
  BudgetDto,
  BudgetHistoryDto,
  BudgetPeriodDto,
  DevNoteDto,
  ExpenseDto,
  OverviewDto,
} from '@finanz/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './test-helpers';

let t: TestApp;

beforeEach(async () => {
  t = await createTestApp('2026-11-20T10:00:00+01:00');
});
afterEach(async () => {
  await t.app.close();
  t.db.close();
});

const overview = async () => (await t.req<OverviewDto>('GET', '/api/overview')).body;
const byName = (o: OverviewDto, name: string) =>
  [...o.monthly, ...o.yearly].find((b) => b.name === name)!;
const budgetId = async (name: string) =>
  (await t.req<BudgetDto[]>('GET', '/api/budgets')).body.find((b) => b.name === name)!.id;
const addExpense = (body: Record<string, unknown>) =>
  t.req<ExpenseDto>('POST', '/api/expenses', { necessity: 2, date: '2026-11-20', ...body });

describe('seed', () => {
  it('creates the default student budget', async () => {
    const o = await overview();
    expect(o.monthly.map((b) => [b.name, b.amountCents])).toEqual([
      ['Haushalt', 20000],
      ['Vergnügen', 8000],
    ]);
    expect(o.yearly.map((b) => [b.name, b.amountCents])).toEqual([
      ['Urlaub', 60000],
      ['Klamotten', 36000],
    ]);
  });

  it('does not seed again after all budgets were archived', async () => {
    const { seedIfEmpty } = await import('./db');
    for (const b of (await t.req<BudgetDto[]>('GET', '/api/budgets')).body) {
      await t.req('DELETE', `/api/budgets/${b.id}`);
    }
    expect(seedIfEmpty(t.db)).toBe(false);
    expect((await overview()).monthly).toEqual([]);
  });
});

describe('acceptance criteria', () => {
  it('2: Haushalt 300 €, expense 112,60 € -> 187,40 € left', async () => {
    const id = await budgetId('Haushalt');
    expect((await t.req('PATCH', `/api/budgets/${id}`, { amountCents: 30000 })).status).toBe(200);
    expect((await addExpense({ budgetId: id, amountCents: 11260 })).status).toBe(201);
    const h = byName(await overview(), 'Haushalt');
    expect(h).toMatchObject({ amountCents: 30000, spentCents: 11260, remainingCents: 18740 });
    // 20 Nov: 11 of 30 days left -> 300 € × 11/30 = 110 €
    expect(h.targetTodayCents).toBe(11000);
  });

  it('3: on the 1st of the next month Haushalt is full again, Urlaub continues', async () => {
    const haushalt = await budgetId('Haushalt');
    const urlaub = await budgetId('Urlaub');
    await addExpense({ budgetId: haushalt, amountCents: 5000 });
    await addExpense({ budgetId: urlaub, amountCents: 25000 });
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(15000);

    t.setNow('2026-12-01T00:00:30+01:00');
    const o = await overview();
    expect(o.date).toBe('2026-12-01');
    expect(byName(o, 'Haushalt')).toMatchObject({ remainingCents: 20000, spentCents: 0 });
    expect(byName(o, 'Urlaub')).toMatchObject({ remainingCents: 35000, spentCents: 25000 });

    // and on 1 January the yearly budget starts over
    t.setNow('2026-12-31T23:00:00Z'); // = 1 Jan 2027 00:00 in Berlin
    expect(byName(await overview(), 'Urlaub').remainingCents).toBe(60000);
  });

  it('4: editing and deleting an expense updates the remaining amount', async () => {
    const id = await budgetId('Haushalt');
    const e = (await addExpense({ budgetId: id, amountCents: 11260 })).body;
    expect((await t.req('PATCH', `/api/expenses/${e.id}`, { amountCents: 2000 })).status).toBe(200);
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(18000);
    expect((await t.req('DELETE', `/api/expenses/${e.id}`)).status).toBe(204);
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(20000);
    expect((await t.req('DELETE', `/api/expenses/${e.id}`)).status).toBe(404);
  });

  it('8: changing an amount keeps the planned amount of past months', async () => {
    const id = await budgetId('Haushalt');
    t.setNow('2026-12-05T12:00:00+01:00');
    await t.req('PATCH', `/api/budgets/${id}`, { amountCents: 35000 });
    const [h] = (await t.req<BudgetHistoryDto[]>('GET', `/api/history?budgetId=${id}`)).body;
    expect(h!.periods.map((p) => [p.key, p.plannedCents])).toEqual([
      ['2026-11', 20000],
      ['2026-12', 35000],
    ]);
    // Changing it twice in the same month replaces the entry
    await t.req('PATCH', `/api/budgets/${id}`, { amountCents: 32000 });
    const [h2] = (await t.req<BudgetHistoryDto[]>('GET', `/api/history?budgetId=${id}`)).body;
    expect(h2!.periods.map((p) => p.plannedCents)).toEqual([20000, 32000]);
  });

  it('9: an expense without necessity is rejected', async () => {
    const id = await budgetId('Haushalt');
    const res = await t.req<{ error: string }>('POST', '/api/expenses', {
      budgetId: id,
      amountCents: 500,
      date: '2026-11-20',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('wie notwendig');
  });
});

describe('budgets', () => {
  it('creates a budget with unique name and fixed period', async () => {
    const res = await t.req<BudgetDto>('POST', '/api/budgets', {
      name: 'Bücher',
      period: 'monthly',
      amountCents: 3000,
      color: '#123456',
      icon: '📚',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Bücher',
      sortOrder: 4,
      firstPeriodStart: '2026-11-01',
    });

    const dup = await t.req<{ error: string }>('POST', '/api/budgets', {
      name: ' haushalt ',
      period: 'monthly',
      amountCents: 100,
    });
    expect(dup.status).toBe(409);

    expect((await t.req('PATCH', `/api/budgets/${res.body.id}`, { period: 'yearly' })).status).toBe(
      400,
    );
    expect(
      (await t.req('PATCH', `/api/budgets/${res.body.id}`, { name: 'Vergnügen' })).status,
    ).toBe(409);
  });

  it('archives and restores', async () => {
    const id = await budgetId('Vergnügen');
    await addExpense({ budgetId: id, amountCents: 1000 });
    const del = await t.req<BudgetDto>('DELETE', `/api/budgets/${id}`);
    expect(del.body.archivedAt).not.toBeNull();
    expect((await overview()).monthly.map((b) => b.name)).toEqual(['Haushalt']);
    expect((await t.req<BudgetDto[]>('GET', '/api/budgets?includeArchived=1')).body).toHaveLength(
      4,
    );
    // No new expenses on archived budgets, but history stays
    expect((await addExpense({ budgetId: id, amountCents: 100 })).status).toBe(400);
    const [h] = (await t.req<BudgetHistoryDto[]>('GET', `/api/history?budgetId=${id}`)).body;
    expect(h!.periods[0]!.spentCents).toBe(1000);

    // Same name while archived is allowed, restoring then conflicts
    const other = await t.req<BudgetDto>('POST', '/api/budgets', {
      name: 'Vergnügen',
      period: 'yearly',
      amountCents: 100,
    });
    expect(other.status).toBe(201);
    expect((await t.req('PATCH', `/api/budgets/${id}`, { archived: false })).status).toBe(409);
    await t.req('DELETE', `/api/budgets/${other.body.id}`);
    const restored = await t.req<BudgetDto>('PATCH', `/api/budgets/${id}`, { archived: false });
    expect(restored.body.archivedAt).toBeNull();
  });

  it('reorders via sortOrder', async () => {
    const id = await budgetId('Vergnügen');
    const haushalt = await budgetId('Haushalt');
    await t.req('PATCH', `/api/budgets/${id}`, { sortOrder: 0 });
    await t.req('PATCH', `/api/budgets/${haushalt}`, { sortOrder: 1 });
    expect((await overview()).monthly.map((b) => b.name)).toEqual(['Vergnügen', 'Haushalt']);
  });

  it('returns the expenses of a period with navigation', async () => {
    const id = await budgetId('Haushalt');
    await addExpense({ budgetId: id, amountCents: 1000, date: '2026-11-02' });
    await addExpense({ budgetId: id, amountCents: 2000, date: '2026-11-15' });
    t.setNow('2026-12-03T09:00:00+01:00');
    await addExpense({ budgetId: id, amountCents: 500, date: '2026-12-02' });

    const cur = (await t.req<BudgetPeriodDto>('GET', `/api/budgets/${id}/expenses`)).body;
    expect(cur).toMatchObject({
      isCurrent: true,
      prevKey: '2026-11',
      nextKey: null,
      spentCents: 500,
    });

    const nov = (await t.req<BudgetPeriodDto>('GET', `/api/budgets/${id}/expenses?period=2026-11`))
      .body;
    expect(nov).toMatchObject({
      isCurrent: false,
      prevKey: null,
      nextKey: '2026-12',
      remainingCents: 17000,
      targetTodayCents: 0,
    });
    expect(nov.expenses.map((e) => e.date)).toEqual(['2026-11-15', '2026-11-02']);
    expect((await t.req('GET', `/api/budgets/${id}/expenses?period=2026`)).status).toBe(400);
  });
});

describe('expenses', () => {
  it('rejects dates before the budget existed', async () => {
    const id = await budgetId('Haushalt');
    const res = await addExpense({ budgetId: id, amountCents: 100, date: '2026-10-31' });
    expect(res.status).toBe(400);
    expect((res.body as unknown as { error: string }).error).toContain('01.11.2026');
    // yearly budgets exist since 1 January
    const urlaub = await budgetId('Urlaub');
    expect(
      (await addExpense({ budgetId: urlaub, amountCents: 100, date: '2026-02-01' })).status,
    ).toBe(201);
  });

  it('remembers the last used budget and stores notes', async () => {
    const id = await budgetId('Vergnügen');
    const res = await addExpense({ budgetId: id, amountCents: 990, note: '  Kino  ' });
    expect(res.body.note).toBe('Kino');
    expect((await overview()).lastUsedBudgetId).toBe(id);
    const cleared = await t.req<ExpenseDto>('PATCH', `/api/expenses/${res.body.id}`, { note: '' });
    expect(cleared.body.note).toBeNull();
  });

  it('can move an expense to another budget', async () => {
    const h = await budgetId('Haushalt');
    const v = await budgetId('Vergnügen');
    const e = (await addExpense({ budgetId: h, amountCents: 1000 })).body;
    await t.req('PATCH', `/api/expenses/${e.id}`, { budgetId: v });
    const o = await overview();
    expect(byName(o, 'Haushalt').spentCents).toBe(0);
    expect(byName(o, 'Vergnügen').spentCents).toBe(1000);
  });
});

describe('history, averages and analysis', () => {
  async function fillMonths() {
    const h = await budgetId('Haushalt');
    // Pretend Haushalt exists since June
    t.db
      .prepare("UPDATE budget_amount_history SET valid_from = '2026-06-01' WHERE budget_id = ?")
      .run(h);
    const amounts: Record<string, number> = {
      '2026-06-10': 25000,
      '2026-07-10': 18000,
      '2026-08-10': 20000,
      '2026-09-10': 21000,
      '2026-10-10': 15000,
      '2026-11-10': 9000,
    };
    for (const [date, amountCents] of Object.entries(amounts)) {
      await addExpense({
        budgetId: h,
        amountCents,
        date,
        necessity: date.endsWith('11-10') ? 1 : 3,
      });
    }
    return h;
  }

  it('reports kept months', async () => {
    const h = await fillMonths();
    t.setNow('2026-12-02T10:00:00+01:00');
    const [hist] = (await t.req<BudgetHistoryDto[]>('GET', `/api/history?budgetId=${h}`)).body;
    expect(hist!.periods.map((p) => p.status)).toEqual([
      'over',
      'kept',
      'kept',
      'over',
      'kept',
      'kept',
      'running',
    ]);
    expect([hist!.kept, hist!.completed]).toEqual([4, 6]);
    expect((await t.req('GET', '/api/history?from=2026-13')).status).toBe(400);
  });

  it('11: averages the last 6 completed months', async () => {
    const h = await fillMonths();
    t.setNow('2026-12-02T10:00:00+01:00');
    const res = (await t.req<AveragesDto>('GET', '/api/averages?months=6')).body;
    const item = res.items.find((i) => i.budget.id === h)!;
    // (250 + 180 + 200 + 210 + 150 + 90) / 6 = 180 €
    expect(item).toMatchObject({ averageCents: 18000, periodsCounted: 6 });
    expect(item.hint).toBeNull(); // 10 % below 200 € -> no hint
    const three = (await t.req<AveragesDto>('GET', '/api/averages?months=3')).body;
    // (210 + 150 + 90) / 3 = 150 € -> 25 % below -> hint
    expect(three.items.find((i) => i.budget.id === h)!.hint).toBe(
      'Du gibst im Schnitt 150\u00a0€ aus, geplant sind 200\u00a0€.',
    );
    expect((await t.req('GET', '/api/averages?months=5')).status).toBe(400);
    expect((await t.req<AveragesDto>('GET', '/api/averages')).body.window).toBe(6);
  });

  it('analyses a month and announces it in the overview', async () => {
    await fillMonths();
    expect((await overview()).analysisReadyMonth).toBe('2026-10');
    t.setNow('2026-12-01T08:00:00+01:00');
    expect((await overview()).analysisReadyMonth).toBe('2026-11');

    const a = (await t.req<AnalysisDto>('GET', '/api/analysis/2026-11')).body;
    expect(a.interim).toBe(false);
    expect(a.totalCents).toBe(9000);
    expect(a.necessity[0]).toMatchObject({ level: 1, amountCents: 9000, shareByAmount: 1 });
    expect(a.monthlyBudgets.map((b) => [b.name, b.kept])).toEqual([
      ['Haushalt', true],
      ['Vergnügen', true],
    ]);
    expect(a.yearlyBudgets.map((b) => b.name)).toEqual(['Urlaub', 'Klamotten']);
    expect(a.comparison).toMatchObject({ prevMonth: '2026-10', prevTotalCents: 15000 });
    // Vergnügen did not exist in June
    const june = (await t.req<AnalysisDto>('GET', '/api/analysis/2026-06')).body;
    expect(june.monthlyBudgets.map((b) => b.name)).toEqual(['Haushalt']);

    expect((await t.req('GET', '/api/analysis/2026-13')).status).toBe(400);
    expect((await t.req<AnalysisDto>('GET', '/api/analysis/2026-12')).body.interim).toBe(true);
  });
});

describe('export', () => {
  it('exports CSV with German number format and JSON', async () => {
    const id = await budgetId('Haushalt');
    await addExpense({ budgetId: id, amountCents: 11260, note: 'Einkauf; groß "Wocheneinkauf"' });
    const csv = await t.req('GET', '/api/export.csv');
    expect(csv.headers['content-disposition']).toBe(
      'attachment; filename="finanz-export-2026-11-20.csv"',
    );
    expect(csv.raw).toBe(
      '\uFEFFDatum;Budget;Periode;Betrag (EUR);Notwendigkeit;Notiz\r\n' +
        '2026-11-20;Haushalt;monatlich;112,60;okay;"Einkauf; groß ""Wocheneinkauf"""\r\n',
    );
    const json = await t.req<{ budgets: unknown[]; expenses: ExpenseDto[] }>(
      'GET',
      '/api/export.json',
    );
    expect(json.body.budgets).toHaveLength(4);
    expect(json.body.expenses[0]!.amountCents).toBe(11260);
  });
});

describe('dev notes', () => {
  it('supports create, edit, done and Markdown export', async () => {
    const a = (
      await t.req<DevNoteDto>('POST', '/api/dev-notes', { text: 'Größere Zahlen\nauf der Karte' })
    ).body;
    t.setNow('2026-11-21T23:30:00Z'); // 22 Nov in Berlin
    const b = (await t.req<DevNoteDto>('POST', '/api/dev-notes', { text: 'Dunkles Design' })).body;
    expect((await t.req('POST', '/api/dev-notes', { text: '   ' })).status).toBe(400);

    let md = await t.req('GET', '/api/dev-notes.md');
    expect(md.headers['content-type']).toContain('text/markdown');
    expect(md.raw).toBe(
      `- [#${a.id}, 2026-11-20] Größere Zahlen\n  auf der Karte\n- [#${b.id}, 2026-11-22] Dunkles Design\n`,
    );

    const done = (await t.req<DevNoteDto>('PATCH', `/api/dev-notes/${a.id}`, { status: 'done' }))
      .body;
    expect(done.doneAt).not.toBeNull();
    md = await t.req('GET', '/api/dev-notes.md');
    expect(md.raw).toBe(`- [#${b.id}, 2026-11-22] Dunkles Design\n`);

    expect((await t.req<DevNoteDto[]>('GET', '/api/dev-notes?status=done')).body).toHaveLength(1);
    expect((await t.req<DevNoteDto[]>('GET', '/api/dev-notes')).body.map((n) => n.id)).toEqual([
      b.id,
      a.id,
    ]);

    const edited = (
      await t.req<DevNoteDto>('PATCH', `/api/dev-notes/${b.id}`, { text: 'Dunkles Design!' })
    ).body;
    expect(edited.text).toBe('Dunkles Design!');
    expect((await t.req('DELETE', `/api/dev-notes/${b.id}`)).status).toBe(204);
    expect((await t.req('GET', '/api/dev-notes.md')).raw).toBe('');
  });
});

describe('misc', () => {
  it('returns JSON 404 for unknown API routes', async () => {
    const res = await t.req<{ error: string }>('GET', '/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Nicht gefunden.');
  });
});
