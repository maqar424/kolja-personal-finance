// Data access. Plain SQL, no ORM.
import {
  budgetForPeriod,
  firstValidFrom,
  nameKey,
  periodOf,
  type BudgetEntry,
  type CategoryDto,
  type DevNoteDto,
  type ExpenseDto,
  type Necessity,
  type PeriodType,
  type SubcategoryDto,
} from '@finanz/shared';
import { insertCategoryRows, type Db } from './db';

interface CategoryRow {
  id: number;
  name: string;
  period: PeriodType;
  color: string | null;
  icon: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

interface SubcategoryRow {
  id: number;
  category_id: number;
  name: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

interface ExpenseRow {
  id: number;
  category_id: number;
  subcategory_id: number | null;
  amount_cents: number;
  date: string;
  necessity: Necessity;
  note: string | null;
  created_at: string;
  updated_at: string;
}

interface DevNoteRow {
  id: number;
  text: string;
  status: 'open' | 'done';
  created_at: string;
  done_at: string | null;
}

export interface CategoryWithHistory {
  dto: CategoryDto;
  history: BudgetEntry[];
}

function toSubcategoryDto(r: SubcategoryRow): SubcategoryDto {
  return {
    id: r.id,
    categoryId: r.category_id,
    name: r.name,
    sortOrder: r.sort_order,
    archivedAt: r.archived_at,
  };
}

export function toExpenseDto(r: ExpenseRow): ExpenseDto {
  return {
    id: r.id,
    categoryId: r.category_id,
    subcategoryId: r.subcategory_id,
    amountCents: r.amount_cents,
    date: r.date,
    necessity: r.necessity,
    note: r.note,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toDevNoteDto(r: DevNoteRow): DevNoteDto {
  return {
    id: r.id,
    text: r.text,
    status: r.status,
    createdAt: r.created_at,
    doneAt: r.done_at,
  };
}

const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(',');

export class Repo {
  constructor(private readonly db: Db) {}

  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }

  // --- Categories ------------------------------------------------------------

  private historyFor(ids: number[]): Map<number, BudgetEntry[]> {
    const map = new Map<number, BudgetEntry[]>();
    if (ids.length === 0) return map;
    const rows = this.db
      .prepare(
        `SELECT category_id, valid_from, amount_cents FROM category_budget
         WHERE category_id IN (${placeholders(ids.length)}) ORDER BY valid_from`,
      )
      .all(...ids) as { category_id: number; valid_from: string; amount_cents: number | null }[];
    for (const r of rows) {
      const list = map.get(r.category_id) ?? [];
      list.push({ validFrom: r.valid_from, amountCents: r.amount_cents });
      map.set(r.category_id, list);
    }
    return map;
  }

  private subcategoriesFor(ids: number[]): Map<number, SubcategoryDto[]> {
    const map = new Map<number, SubcategoryDto[]>();
    if (ids.length === 0) return map;
    const rows = this.db
      .prepare(
        `SELECT * FROM subcategory WHERE category_id IN (${placeholders(ids.length)})
         ORDER BY archived_at IS NOT NULL, sort_order, id`,
      )
      .all(...ids) as SubcategoryRow[];
    for (const r of rows) {
      const list = map.get(r.category_id) ?? [];
      list.push(toSubcategoryDto(r));
      map.set(r.category_id, list);
    }
    return map;
  }

  private toCategories(rows: CategoryRow[], today: string): CategoryWithHistory[] {
    const ids = rows.map((r) => r.id);
    const histories = this.historyFor(ids);
    const subcategories = this.subcategoriesFor(ids);
    return rows.map((r) => {
      const history = histories.get(r.id) ?? [];
      const currentStart = periodOf(r.period, today).start;
      return {
        history,
        dto: {
          id: r.id,
          name: r.name,
          period: r.period,
          budgetCents: budgetForPeriod(history, currentStart),
          color: r.color,
          icon: r.icon,
          sortOrder: r.sort_order,
          archivedAt: r.archived_at,
          createdAt: r.created_at,
          firstPeriodStart: firstValidFrom(history) ?? currentStart,
          subcategories: subcategories.get(r.id) ?? [],
        },
      };
    });
  }

  listCategories(today: string, opts: { includeArchived?: boolean } = {}): CategoryWithHistory[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM category ${opts.includeArchived ? '' : 'WHERE archived_at IS NULL'}
         ORDER BY archived_at IS NOT NULL, sort_order, id`,
      )
      .all() as CategoryRow[];
    return this.toCategories(rows, today);
  }

  getCategory(id: number, today: string): CategoryWithHistory | null {
    const row = this.db.prepare('SELECT * FROM category WHERE id = ?').get(id) as
      CategoryRow | undefined;
    return row ? this.toCategories([row], today)[0]! : null;
  }

  /** True if an active category other than `exceptId` already uses this name. */
  activeNameTaken(name: string, exceptId?: number): boolean {
    const names = this.db
      .prepare('SELECT id, name FROM category WHERE archived_at IS NULL')
      .all() as { id: number; name: string }[];
    const wanted = nameKey(name);
    return names.some((c) => c.id !== exceptId && nameKey(c.name) === wanted);
  }

  insertCategory(input: {
    name: string;
    period: PeriodType;
    budgetCents: number | null;
    color: string | null;
    icon: string | null;
    validFrom: string;
    createdAt: string;
    subcategories: readonly string[];
  }): number {
    return this.transaction(() => {
      const sortOrder = this.db
        .prepare('SELECT COALESCE(MAX(sort_order) + 1, 0) FROM category')
        .pluck()
        .get() as number;
      return insertCategoryRows(this.db, { ...input, sortOrder });
    });
  }

  updateCategoryFields(
    id: number,
    fields: Partial<{
      name: string;
      color: string | null;
      icon: string | null;
      sort_order: number;
      archived_at: string | null;
    }>,
  ): void {
    const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return;
    this.db
      .prepare(`UPDATE category SET ${entries.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`)
      .run(...entries.map(([, v]) => v), id);
  }

  /**
   * Sets the budget valid from the given period start (null = no budget);
   * replaces an entry for the same start and drops later ones.
   */
  setBudgetFrom(categoryId: number, validFrom: string, amountCents: number | null): void {
    this.db
      .prepare(
        `INSERT INTO category_budget (category_id, valid_from, amount_cents) VALUES (?, ?, ?)
         ON CONFLICT (category_id, valid_from) DO UPDATE SET amount_cents = excluded.amount_cents`,
      )
      .run(categoryId, validFrom, amountCents);
    this.db
      .prepare('DELETE FROM category_budget WHERE category_id = ? AND valid_from > ?')
      .run(categoryId, validFrom);
  }

  // --- Subcategories ---------------------------------------------------------

  getSubcategory(id: number): SubcategoryDto | null {
    const row = this.db.prepare('SELECT * FROM subcategory WHERE id = ?').get(id) as
      SubcategoryRow | undefined;
    return row ? toSubcategoryDto(row) : null;
  }

  insertSubcategory(categoryId: number, name: string, sortOrder: number, now: string): number {
    const { lastInsertRowid } = this.db
      .prepare(
        'INSERT INTO subcategory (category_id, name, sort_order, created_at) VALUES (?, ?, ?, ?)',
      )
      .run(categoryId, name, sortOrder, now);
    return Number(lastInsertRowid);
  }

  updateSubcategory(
    id: number,
    fields: { name: string; sort_order: number; archived_at: string | null },
  ): void {
    this.db
      .prepare('UPDATE subcategory SET name = ?, sort_order = ?, archived_at = ? WHERE id = ?')
      .run(fields.name, fields.sort_order, fields.archived_at, id);
  }

  /** Archives all active subcategories of a category (first step of a full list update). */
  archiveActiveSubcategories(categoryId: number, now: string): void {
    this.db
      .prepare(
        'UPDATE subcategory SET archived_at = ? WHERE category_id = ? AND archived_at IS NULL',
      )
      .run(now, categoryId);
  }

  // --- Expenses --------------------------------------------------------------

  getExpense(id: number): ExpenseDto | null {
    const row = this.db.prepare('SELECT * FROM expense WHERE id = ?').get(id) as
      ExpenseRow | undefined;
    return row ? toExpenseDto(row) : null;
  }

  /** Expenses in a date range (inclusive), newest first. Optionally for one category. */
  listExpenses(range: { from?: string; to?: string; categoryId?: number } = {}): ExpenseDto[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (range.categoryId !== undefined) {
      where.push('category_id = ?');
      params.push(range.categoryId);
    }
    if (range.from) {
      where.push('date >= ?');
      params.push(range.from);
    }
    if (range.to) {
      where.push('date <= ?');
      params.push(range.to);
    }
    const rows = this.db
      .prepare(
        `SELECT * FROM expense ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY date DESC, created_at DESC, id DESC`,
      )
      .all(...params) as ExpenseRow[];
    return rows.map(toExpenseDto);
  }

  /** Sum per category for a date range. */
  spentByCategory(from: string, to: string): Map<number, number> {
    const rows = this.db
      .prepare(
        `SELECT category_id, SUM(amount_cents) AS total FROM expense
         WHERE date >= ? AND date <= ? GROUP BY category_id`,
      )
      .all(from, to) as { category_id: number; total: number }[];
    return new Map(rows.map((r) => [r.category_id, r.total]));
  }

  countExpenses(from: string, to: string): number {
    return this.db
      .prepare('SELECT COUNT(*) FROM expense WHERE date >= ? AND date <= ?')
      .pluck()
      .get(from, to) as number;
  }

  insertExpense(input: {
    categoryId: number;
    subcategoryId: number | null;
    amountCents: number;
    date: string;
    necessity: Necessity;
    note: string | null;
    now: string;
  }): number {
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO expense (category_id, subcategory_id, amount_cents, date, necessity, note,
           created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.categoryId,
        input.subcategoryId,
        input.amountCents,
        input.date,
        input.necessity,
        input.note,
        input.now,
        input.now,
      );
    return Number(lastInsertRowid);
  }

  updateExpense(id: number, e: Omit<ExpenseDto, 'id' | 'createdAt'>): void {
    this.db
      .prepare(
        `UPDATE expense SET category_id = ?, subcategory_id = ?, amount_cents = ?, date = ?,
         necessity = ?, note = ?, updated_at = ? WHERE id = ?`,
      )
      .run(
        e.categoryId,
        e.subcategoryId,
        e.amountCents,
        e.date,
        e.necessity,
        e.note,
        e.updatedAt,
        id,
      );
  }

  deleteExpense(id: number): boolean {
    return this.db.prepare('DELETE FROM expense WHERE id = ?').run(id).changes > 0;
  }

  // --- Dev notes -------------------------------------------------------------

  listDevNotes(status: 'open' | 'done' | 'all'): DevNoteDto[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM dev_note ${status === 'all' ? '' : 'WHERE status = ?'}
         ORDER BY created_at DESC, id DESC`,
      )
      .all(...(status === 'all' ? [] : [status])) as DevNoteRow[];
    return rows.map(toDevNoteDto);
  }

  getDevNote(id: number): DevNoteDto | null {
    const row = this.db.prepare('SELECT * FROM dev_note WHERE id = ?').get(id) as
      DevNoteRow | undefined;
    return row ? toDevNoteDto(row) : null;
  }

  insertDevNote(text: string, now: string): number {
    const { lastInsertRowid } = this.db
      .prepare("INSERT INTO dev_note (text, status, created_at) VALUES (?, 'open', ?)")
      .run(text, now);
    return Number(lastInsertRowid);
  }

  updateDevNote(id: number, note: Pick<DevNoteDto, 'text' | 'status' | 'doneAt'>): void {
    this.db
      .prepare('UPDATE dev_note SET text = ?, status = ?, done_at = ? WHERE id = ?')
      .run(note.text, note.status, note.doneAt, id);
  }

  deleteDevNote(id: number): boolean {
    return this.db.prepare('DELETE FROM dev_note WHERE id = ?').run(id).changes > 0;
  }
}
