import type {
  AnalysisDto,
  AveragesDto,
  CategoryDto,
  CategoryHistoryDto,
  CategoryPeriodDto,
  DevNoteDto,
  ExpenseDto,
  OverviewDto,
  SubcategoryDto,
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
  [...o.monthly, ...o.yearly].find((c) => c.name === name)!;
const category = async (name: string) =>
  (await t.req<CategoryDto[]>('GET', '/api/categories?includeArchived=1')).body.find(
    (c) => c.name === name,
  )!;
const categoryId = async (name: string) => (await category(name)).id;
const sub = (c: CategoryDto, name: string) => c.subcategories.find((s) => s.name === name)!;
const addExpense = (body: Record<string, unknown>) =>
  t.req<ExpenseDto>('POST', '/api/expenses', { necessity: 2, date: '2026-11-20', ...body });
const createCategory = (body: Record<string, unknown>) =>
  t.req<CategoryDto>('POST', '/api/categories', { period: 'monthly', ...body });
const history = async (id: number) =>
  (await t.req<CategoryHistoryDto[]>('GET', `/api/history?categoryId=${id}`)).body[0]!;
const activeSubs = (c: CategoryDto) =>
  c.subcategories.filter((s) => s.archivedAt === null).map((s) => s.name);

describe('seed', () => {
  it('creates the default categories, with and without budget', async () => {
    const o = await overview();
    expect(o.monthly.map((c) => [c.name, c.budgetCents])).toEqual([['Haushalt', 20000]]);
    expect(o.yearly.map((c) => [c.name, c.budgetCents])).toEqual([
      ['Anschaffungen', null],
      ['Urlaub', 60000],
    ]);
    expect(activeSubs(byName(o, 'Haushalt'))).toEqual(['Lebensmittel', 'Drogerie']);
    expect(activeSubs(byName(o, 'Urlaub'))).toEqual([]);
  });

  it('does not seed again after all categories were archived', async () => {
    const { seedIfEmpty } = await import('./db');
    for (const c of (await t.req<CategoryDto[]>('GET', '/api/categories')).body) {
      await t.req('DELETE', `/api/categories/${c.id}`);
    }
    expect(seedIfEmpty(t.db)).toBe(false);
    expect((await overview()).monthly).toEqual([]);
  });
});

describe('acceptance criteria', () => {
  it('2: Haushalt 300 €, expense 112,60 € -> 187,40 € left', async () => {
    const id = await categoryId('Haushalt');
    expect((await t.req('PATCH', `/api/categories/${id}`, { budgetCents: 30000 })).status).toBe(
      200,
    );
    expect((await addExpense({ categoryId: id, amountCents: 11260 })).status).toBe(201);
    const h = byName(await overview(), 'Haushalt');
    expect(h).toMatchObject({ budgetCents: 30000, spentCents: 11260, remainingCents: 18740 });
    // 20 Nov: 11 of 30 days left -> 300 € × 11/30 = 110 €
    expect(h.targetTodayCents).toBe(11000);
  });

  it('3: on the 1st of the next month Haushalt is full again, Urlaub continues', async () => {
    const haushalt = await categoryId('Haushalt');
    const urlaub = await categoryId('Urlaub');
    const anschaffungen = await categoryId('Anschaffungen');
    await addExpense({ categoryId: haushalt, amountCents: 5000 });
    await addExpense({ categoryId: urlaub, amountCents: 25000 });
    await addExpense({ categoryId: anschaffungen, amountCents: 8000 });
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(15000);

    t.setNow('2026-12-01T00:00:30+01:00');
    const o = await overview();
    expect(o.date).toBe('2026-12-01');
    expect(byName(o, 'Haushalt')).toMatchObject({ remainingCents: 20000, spentCents: 0 });
    expect(byName(o, 'Urlaub')).toMatchObject({ remainingCents: 35000, spentCents: 25000 });
    expect(byName(o, 'Anschaffungen')).toMatchObject({ spentCents: 8000, remainingCents: null });

    // and on 1 January the yearly categories start over
    t.setNow('2026-12-31T23:00:00Z'); // = 1 Jan 2027 00:00 in Berlin
    const jan = await overview();
    expect(byName(jan, 'Urlaub').remainingCents).toBe(60000);
    expect(byName(jan, 'Anschaffungen').spentCents).toBe(0);
  });

  it('4: editing and deleting an expense updates the remaining amount', async () => {
    const id = await categoryId('Haushalt');
    const e = (await addExpense({ categoryId: id, amountCents: 11260 })).body;
    expect((await t.req('PATCH', `/api/expenses/${e.id}`, { amountCents: 2000 })).status).toBe(200);
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(18000);
    expect((await t.req('DELETE', `/api/expenses/${e.id}`)).status).toBe(204);
    expect(byName(await overview(), 'Haushalt').remainingCents).toBe(20000);
    expect((await t.req('DELETE', `/api/expenses/${e.id}`)).status).toBe(404);
  });

  it('8: changing a budget keeps the budget of past months', async () => {
    const id = await categoryId('Haushalt');
    t.setNow('2026-12-05T12:00:00+01:00');
    await t.req('PATCH', `/api/categories/${id}`, { budgetCents: 35000 });
    expect((await history(id)).periods.map((p) => [p.key, p.budgetCents])).toEqual([
      ['2026-11', 20000],
      ['2026-12', 35000],
    ]);
    // Changing it twice in the same month replaces the entry
    await t.req('PATCH', `/api/categories/${id}`, { budgetCents: 32000 });
    expect((await history(id)).periods.map((p) => p.budgetCents)).toEqual([20000, 32000]);
  });

  it('9: an expense without necessity is rejected', async () => {
    const id = await categoryId('Haushalt');
    const res = await t.req<{ error: string }>('POST', '/api/expenses', {
      categoryId: id,
      amountCents: 500,
      date: '2026-11-20',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('wie notwendig');
  });
});

describe('categories', () => {
  it('creates a category with unique name and fixed period', async () => {
    const res = await createCategory({
      name: 'Bücher',
      budgetCents: 3000,
      color: '#123456',
      icon: '📚',
      subcategories: [{ name: 'Studium' }, { name: 'Romane' }],
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Bücher',
      budgetCents: 3000,
      sortOrder: 3,
      firstPeriodStart: '2026-11-01',
    });
    expect(activeSubs(res.body)).toEqual(['Studium', 'Romane']);

    const dup = await createCategory({ name: ' haushalt ' });
    expect(dup.status).toBe(409);
    expect(
      (await t.req('PATCH', `/api/categories/${res.body.id}`, { period: 'yearly' })).status,
    ).toBe(400);
    expect(
      (await t.req('PATCH', `/api/categories/${res.body.id}`, { name: 'Urlaub' })).status,
    ).toBe(409);
  });

  it('tracks a category without budget', async () => {
    const res = await createCategory({ name: 'Essen gehen' });
    expect(res.body.budgetCents).toBeNull();
    await addExpense({ categoryId: res.body.id, amountCents: 2350 });
    expect(byName(await overview(), 'Essen gehen')).toMatchObject({
      budgetCents: null,
      spentCents: 2350,
      remainingCents: null,
      targetTodayCents: null,
    });
    const period = (
      await t.req<CategoryPeriodDto>('GET', `/api/categories/${res.body.id}/expenses`)
    ).body;
    expect(period).toMatchObject({ budgetCents: null, spentCents: 2350, remainingCents: null });
  });

  it('adds and removes a budget from the current period on', async () => {
    const { body: c } = await createCategory({ name: 'Essen gehen' });
    await addExpense({ categoryId: c.id, amountCents: 5000 });

    t.setNow('2026-12-10T12:00:00+01:00');
    const withBudget = await t.req<CategoryDto>('PATCH', `/api/categories/${c.id}`, {
      budgetCents: 8000,
    });
    expect(withBudget.body.budgetCents).toBe(8000);
    await addExpense({ categoryId: c.id, amountCents: 9000, date: '2026-12-10' });

    t.setNow('2027-01-03T12:00:00+01:00');
    await t.req('PATCH', `/api/categories/${c.id}`, { budgetCents: null });
    expect(byName(await overview(), 'Essen gehen').budgetCents).toBeNull();

    const h = await history(c.id);
    expect(h.periods.map((p) => [p.key, p.budgetCents, p.diffCents, p.status])).toEqual([
      ['2026-11', null, null, 'none'],
      ['2026-12', 8000, -1000, 'over'],
      ['2027-01', null, null, 'running'],
    ]);
    expect([h.kept, h.completed]).toEqual([0, 1]);
  });

  it('archives and restores', async () => {
    const { body: c } = await createCategory({ name: 'Vergnügen', budgetCents: 8000 });
    await addExpense({ categoryId: c.id, amountCents: 1000 });
    const del = await t.req<CategoryDto>('DELETE', `/api/categories/${c.id}`);
    expect(del.body.archivedAt).not.toBeNull();
    expect((await overview()).monthly.map((x) => x.name)).toEqual(['Haushalt']);
    expect(
      (await t.req<CategoryDto[]>('GET', '/api/categories?includeArchived=1')).body,
    ).toHaveLength(4);
    // No new expenses in archived categories, but history stays
    expect((await addExpense({ categoryId: c.id, amountCents: 100 })).status).toBe(400);
    expect((await history(c.id)).periods[0]!.spentCents).toBe(1000);

    // Same name while archived is allowed, restoring then conflicts
    const other = await createCategory({ name: 'Vergnügen', period: 'yearly' });
    expect(other.status).toBe(201);
    expect((await t.req('PATCH', `/api/categories/${c.id}`, { archived: false })).status).toBe(409);
    await t.req('DELETE', `/api/categories/${other.body.id}`);
    const restored = await t.req<CategoryDto>('PATCH', `/api/categories/${c.id}`, {
      archived: false,
    });
    expect(restored.body.archivedAt).toBeNull();
  });

  it('reorders via sortOrder', async () => {
    const { body: v } = await createCategory({ name: 'Vergnügen' });
    const haushalt = await categoryId('Haushalt');
    await t.req('PATCH', `/api/categories/${v.id}`, { sortOrder: 0 });
    await t.req('PATCH', `/api/categories/${haushalt}`, { sortOrder: 1 });
    expect((await overview()).monthly.map((c) => c.name)).toEqual(['Vergnügen', 'Haushalt']);
  });

  it('returns the expenses of a period with navigation and subcategory totals', async () => {
    const h = await category('Haushalt');
    const food = sub(h, 'Lebensmittel').id;
    await addExpense({ categoryId: h.id, amountCents: 1000, date: '2026-11-02' });
    await addExpense({
      categoryId: h.id,
      subcategoryId: food,
      amountCents: 2000,
      date: '2026-11-15',
    });
    await addExpense({ categoryId: h.id, subcategoryId: food, amountCents: 300 });
    t.setNow('2026-12-03T09:00:00+01:00');
    await addExpense({ categoryId: h.id, amountCents: 500, date: '2026-12-02' });

    const cur = (await t.req<CategoryPeriodDto>('GET', `/api/categories/${h.id}/expenses`)).body;
    expect(cur).toMatchObject({
      isCurrent: true,
      prevKey: '2026-11',
      nextKey: null,
      spentCents: 500,
    });

    const nov = (
      await t.req<CategoryPeriodDto>('GET', `/api/categories/${h.id}/expenses?period=2026-11`)
    ).body;
    expect(nov).toMatchObject({
      isCurrent: false,
      prevKey: null,
      nextKey: '2026-12',
      remainingCents: 16700,
      targetTodayCents: 0,
    });
    expect(nov.expenses.map((e) => e.date)).toEqual(['2026-11-20', '2026-11-15', '2026-11-02']);
    expect(nov.bySubcategory).toEqual([
      { subcategoryId: food, name: 'Lebensmittel', spentCents: 2300, count: 2 },
      { subcategoryId: null, name: null, spentCents: 1000, count: 1 },
    ]);
    expect((await t.req('GET', `/api/categories/${h.id}/expenses?period=2026`)).status).toBe(400);
  });
});

describe('subcategories', () => {
  it('replaces the list: rename, add, reorder, remove', async () => {
    const h = await category('Haushalt');
    const food = sub(h, 'Lebensmittel');
    const drug = sub(h, 'Drogerie');
    const res = await t.req<CategoryDto>('PATCH', `/api/categories/${h.id}`, {
      subcategories: [{ name: 'Putzmittel' }, { id: food.id, name: 'Supermarkt' }],
    });
    expect(res.status).toBe(200);
    expect(activeSubs(res.body)).toEqual(['Putzmittel', 'Supermarkt']);
    expect(sub(res.body, 'Supermarkt').id).toBe(food.id);
    expect(sub(res.body, 'Drogerie').archivedAt).not.toBeNull();

    // Adding a removed name again restores it (old expenses stay linked)
    const again = await t.req<CategoryDto>('PATCH', `/api/categories/${h.id}`, {
      subcategories: [{ id: food.id, name: 'Supermarkt' }, { name: 'drogerie' }],
    });
    expect(sub(again.body, 'drogerie').id).toBe(drug.id);
    expect(activeSubs(again.body)).toEqual(['Supermarkt', 'drogerie']);

    // Swapping two names in one go does not trip over the unique index
    const swapped = await t.req<CategoryDto>('PATCH', `/api/categories/${h.id}`, {
      subcategories: [
        { id: food.id, name: 'drogerie' },
        { id: drug.id, name: 'Supermarkt' },
      ],
    });
    expect(swapped.status).toBe(200);
    expect(sub(swapped.body, 'drogerie').id).toBe(food.id);
  });

  it('rejects duplicates and subcategories of other categories', async () => {
    const h = await category('Haushalt');
    const a = await category('Anschaffungen');
    const dup = await t.req<{ error: string }>('PATCH', `/api/categories/${h.id}`, {
      subcategories: [{ name: 'A' }, { name: 'a' }],
    });
    expect(dup.status).toBe(400);
    expect(dup.body.error).toContain('doppelt');
    const foreign = await t.req('PATCH', `/api/categories/${h.id}`, {
      subcategories: [{ id: sub(a, 'Technik').id, name: 'Technik' }],
    });
    expect(foreign.status).toBe(400);
  });

  it('quick-adds from the expense form', async () => {
    const id = await categoryId('Haushalt');
    const url = `/api/categories/${id}/subcategories`;
    const created = await t.req<SubcategoryDto>('POST', url, { name: ' Getränke ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Getränke', categoryId: id, sortOrder: 2 });

    const existing = await t.req<SubcategoryDto>('POST', url, { name: 'getränke' });
    expect(existing.status).toBe(200);
    expect(existing.body.id).toBe(created.body.id);

    // An archived one with the same name comes back
    await t.req('PATCH', `/api/categories/${id}`, { subcategories: [] });
    const restored = await t.req<SubcategoryDto>('POST', url, { name: 'Drogerie' });
    expect(restored.body).toMatchObject({ name: 'Drogerie', archivedAt: null, sortOrder: 0 });
    expect(activeSubs(await category('Haushalt'))).toEqual(['Drogerie']);

    expect((await t.req('POST', url, { name: '' })).status).toBe(400);
    await t.req('DELETE', `/api/categories/${id}`);
    expect((await t.req('POST', url, { name: 'Neu' })).status).toBe(400);
  });
});

describe('expenses', () => {
  it('rejects dates before the category existed', async () => {
    const id = await categoryId('Haushalt');
    const res = await addExpense({ categoryId: id, amountCents: 100, date: '2026-10-31' });
    expect(res.status).toBe(400);
    expect((res.body as unknown as { error: string }).error).toContain('01.11.2026');
    // yearly categories exist since 1 January
    const urlaub = await categoryId('Urlaub');
    expect(
      (await addExpense({ categoryId: urlaub, amountCents: 100, date: '2026-02-01' })).status,
    ).toBe(201);
  });

  it('stores notes and subcategories', async () => {
    const h = await category('Haushalt');
    const res = await addExpense({
      categoryId: h.id,
      subcategoryId: sub(h, 'Drogerie').id,
      amountCents: 990,
      note: '  Zahnpasta  ',
    });
    expect(res.body).toMatchObject({ note: 'Zahnpasta', subcategoryId: sub(h, 'Drogerie').id });
    const cleared = await t.req<ExpenseDto>('PATCH', `/api/expenses/${res.body.id}`, {
      note: '',
      subcategoryId: null,
    });
    expect(cleared.body).toMatchObject({ note: null, subcategoryId: null });
  });

  it('only accepts active subcategories of the same category', async () => {
    const h = await category('Haushalt');
    const a = await category('Anschaffungen');
    const foreign = await addExpense({
      categoryId: h.id,
      subcategoryId: sub(a, 'Technik').id,
      amountCents: 100,
    });
    expect(foreign.status).toBe(400);

    const drug = sub(h, 'Drogerie').id;
    const e = (await addExpense({ categoryId: h.id, subcategoryId: drug, amountCents: 100 })).body;
    await t.req('PATCH', `/api/categories/${h.id}`, {
      subcategories: [{ id: sub(h, 'Lebensmittel').id, name: 'Lebensmittel' }],
    });
    // New expenses cannot use the archived subcategory, the existing one keeps it
    expect(
      (await addExpense({ categoryId: h.id, subcategoryId: drug, amountCents: 100 })).status,
    ).toBe(400);
    const edited = await t.req<ExpenseDto>('PATCH', `/api/expenses/${e.id}`, { amountCents: 200 });
    expect(edited.status).toBe(200);
    expect(edited.body.subcategoryId).toBe(drug);
  });

  it('can move an expense to another category, which clears the subcategory', async () => {
    const h = await category('Haushalt');
    const a = await categoryId('Anschaffungen');
    const e = (
      await addExpense({
        categoryId: h.id,
        subcategoryId: sub(h, 'Drogerie').id,
        amountCents: 1000,
      })
    ).body;
    const moved = await t.req<ExpenseDto>('PATCH', `/api/expenses/${e.id}`, { categoryId: a });
    expect(moved.body).toMatchObject({ categoryId: a, subcategoryId: null });
    const o = await overview();
    expect(byName(o, 'Haushalt').spentCents).toBe(0);
    expect(byName(o, 'Anschaffungen').spentCents).toBe(1000);
  });
});

describe('history, averages and analysis', () => {
  async function fillMonths() {
    const h = await categoryId('Haushalt');
    // Pretend Haushalt exists since June
    t.db
      .prepare("UPDATE category_budget SET valid_from = '2026-06-01' WHERE category_id = ?")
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
        categoryId: h,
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
    const hist = await history(h);
    expect(hist.periods.map((p) => p.status)).toEqual([
      'over',
      'kept',
      'kept',
      'over',
      'kept',
      'kept',
      'running',
    ]);
    expect([hist.kept, hist.completed]).toEqual([4, 6]);
    expect((await t.req('GET', '/api/history?from=2026-13')).status).toBe(400);
  });

  it('11: averages the last 6 completed months', async () => {
    const h = await fillMonths();
    t.setNow('2026-12-02T10:00:00+01:00');
    const res = (await t.req<AveragesDto>('GET', '/api/averages?months=6')).body;
    const item = res.items.find((i) => i.category.id === h)!;
    // (250 + 180 + 200 + 210 + 150 + 90) / 6 = 180 €
    expect(item).toMatchObject({ averageCents: 18000, periodsCounted: 6 });
    expect(item.hint).toBeNull(); // 10 % below 200 € -> no hint
    const three = (await t.req<AveragesDto>('GET', '/api/averages?months=3')).body;
    // (210 + 150 + 90) / 3 = 150 € -> 25 % below -> hint
    expect(three.items.find((i) => i.category.id === h)!.hint).toBe(
      'Du gibst im Schnitt 150\u00a0€ aus, geplant sind 200\u00a0€.',
    );
    // Categories without budget get an average, but no hint
    const a = await categoryId('Anschaffungen');
    expect(three.items.find((i) => i.category.id === a)).toMatchObject({ hint: null });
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
    expect(a.budgets.map((b) => [b.name, b.kept])).toEqual([['Haushalt', true]]);
    expect(a.others.map((b) => b.name)).toEqual(['Anschaffungen', 'Urlaub']);
    expect(a.comparison).toMatchObject({ prevMonth: '2026-10', prevTotalCents: 15000 });
    // A monthly category created in November did not exist in June
    t.db
      .prepare("INSERT INTO category (name, period, created_at) VALUES ('Neu', 'monthly', 'x')")
      .run();
    t.db
      .prepare(
        "INSERT INTO category_budget (category_id, valid_from, amount_cents) VALUES (last_insert_rowid(), '2026-11-01', 5000)",
      )
      .run();
    const june = (await t.req<AnalysisDto>('GET', '/api/analysis/2026-06')).body;
    expect(june.budgets.map((b) => b.name)).toEqual(['Haushalt']);
    expect(june.others.map((b) => b.name)).not.toContain('Neu');

    expect((await t.req('GET', '/api/analysis/2026-13')).status).toBe(400);
    expect((await t.req<AnalysisDto>('GET', '/api/analysis/2026-12')).body.interim).toBe(true);
  });
});

describe('export', () => {
  it('exports CSV with German number format and JSON', async () => {
    const h = await category('Haushalt');
    await addExpense({
      categoryId: h.id,
      subcategoryId: sub(h, 'Lebensmittel').id,
      amountCents: 11260,
      note: 'Einkauf; groß "Wocheneinkauf"',
    });
    const csv = await t.req('GET', '/api/export.csv');
    expect(csv.headers['content-disposition']).toBe(
      'attachment; filename="finanz-export-2026-11-20.csv"',
    );
    expect(csv.raw).toBe(
      '\uFEFFDatum;Kategorie;Unterkategorie;Periode;Betrag (EUR);Notwendigkeit;Notiz\r\n' +
        '2026-11-20;Haushalt;Lebensmittel;monatlich;112,60;Angemessen;"Einkauf; groß ""Wocheneinkauf"""\r\n',
    );
    const json = await t.req<{ categories: CategoryDto[]; expenses: ExpenseDto[] }>(
      'GET',
      '/api/export.json',
    );
    expect(json.body.categories).toHaveLength(3);
    expect(json.body.categories[0]!.subcategories).toHaveLength(2);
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
