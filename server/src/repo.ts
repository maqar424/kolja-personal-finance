// Data access. Plain SQL, no ORM.
import {
  amountForPeriod,
  firstValidFrom,
  periodOf,
  type AmountHistoryEntry,
  type BudgetDto,
  type DevNoteDto,
  type ExpenseDto,
  type Necessity,
  type PeriodType,
} from '@finanz/shared';
import type { Db } from './db';

interface BudgetRow {
  id: number;
  name: string;
  period: PeriodType;
  amount_cents: number;
  color: string | null;
  icon: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

interface ExpenseRow {
  id: number;
  budget_id: number;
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

export interface BudgetWithHistory {
  dto: BudgetDto;
  history: AmountHistoryEntry[];
}

export function toExpenseDto(r: ExpenseRow): ExpenseDto {
  return {
    id: r.id,
    budgetId: r.budget_id,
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

export class Repo {
  constructor(private readonly db: Db) {}

  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }

  // --- Budgets ---------------------------------------------------------------

  private historyFor(ids: number[]): Map<number, AmountHistoryEntry[]> {
    const map = new Map<number, AmountHistoryEntry[]>();
    if (ids.length === 0) return map;
    const rows = this.db
      .prepare(
        `SELECT budget_id, valid_from, amount_cents FROM budget_amount_history
         WHERE budget_id IN (${ids.map(() => '?').join(',')}) ORDER BY valid_from`,
      )
      .all(...ids) as { budget_id: number; valid_from: string; amount_cents: number }[];
    for (const r of rows) {
      const list = map.get(r.budget_id) ?? [];
      list.push({ validFrom: r.valid_from, amountCents: r.amount_cents });
      map.set(r.budget_id, list);
    }
    return map;
  }

  private toBudgets(rows: BudgetRow[], today: string): BudgetWithHistory[] {
    const histories = this.historyFor(rows.map((r) => r.id));
    return rows.map((r) => {
      const history = histories.get(r.id) ?? [];
      const current = amountForPeriod(history, periodOf(r.period, today).start);
      return {
        history,
        dto: {
          id: r.id,
          name: r.name,
          period: r.period,
          amountCents: current ?? r.amount_cents,
          color: r.color,
          icon: r.icon,
          sortOrder: r.sort_order,
          archivedAt: r.archived_at,
          createdAt: r.created_at,
          firstPeriodStart: firstValidFrom(history) ?? periodOf(r.period, today).start,
        },
      };
    });
  }

  listBudgets(today: string, opts: { includeArchived?: boolean } = {}): BudgetWithHistory[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM budget ${opts.includeArchived ? '' : 'WHERE archived_at IS NULL'}
         ORDER BY archived_at IS NOT NULL, sort_order, id`,
      )
      .all() as BudgetRow[];
    return this.toBudgets(rows, today);
  }

  getBudget(id: number, today: string): BudgetWithHistory | null {
    const row = this.db.prepare('SELECT * FROM budget WHERE id = ?').get(id) as
      BudgetRow | undefined;
    return row ? this.toBudgets([row], today)[0]! : null;
  }

  /** True if an active budget other than `exceptId` already uses this name. */
  activeNameTaken(name: string, exceptId?: number): boolean {
    const names = this.db
      .prepare('SELECT id, name FROM budget WHERE archived_at IS NULL')
      .all() as { id: number; name: string }[];
    const wanted = name.trim().toLocaleLowerCase('de-DE');
    return names.some((b) => b.id !== exceptId && b.name.toLocaleLowerCase('de-DE') === wanted);
  }

  insertBudget(input: {
    name: string;
    period: PeriodType;
    amountCents: number;
    color: string | null;
    icon: string | null;
    validFrom: string;
    createdAt: string;
  }): number {
    return this.transaction(() => {
      const sortOrder = this.db
        .prepare('SELECT COALESCE(MAX(sort_order) + 1, 0) FROM budget')
        .pluck()
        .get() as number;
      const { lastInsertRowid } = this.db
        .prepare(
          `INSERT INTO budget (name, period, amount_cents, color, icon, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.name,
          input.period,
          input.amountCents,
          input.color,
          input.icon,
          sortOrder,
          input.createdAt,
        );
      const id = Number(lastInsertRowid);
      this.setAmountFrom(id, input.validFrom, input.amountCents);
      return id;
    });
  }

  updateBudgetFields(
    id: number,
    fields: Partial<{
      name: string;
      color: string | null;
      icon: string | null;
      sort_order: number;
      archived_at: string | null;
      amount_cents: number;
    }>,
  ): void {
    const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return;
    this.db
      .prepare(`UPDATE budget SET ${entries.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`)
      .run(...entries.map(([, v]) => v), id);
  }

  /** Sets the amount valid from the given period start (replaces an entry for the same start). */
  setAmountFrom(budgetId: number, validFrom: string, amountCents: number): void {
    this.db
      .prepare(
        `INSERT INTO budget_amount_history (budget_id, valid_from, amount_cents) VALUES (?, ?, ?)
         ON CONFLICT (budget_id, valid_from) DO UPDATE SET amount_cents = excluded.amount_cents`,
      )
      .run(budgetId, validFrom, amountCents);
    // Entries starting later than this one are superseded by the change.
    this.db
      .prepare('DELETE FROM budget_amount_history WHERE budget_id = ? AND valid_from > ?')
      .run(budgetId, validFrom);
  }

  // --- Expenses --------------------------------------------------------------

  getExpense(id: number): ExpenseDto | null {
    const row = this.db.prepare('SELECT * FROM expense WHERE id = ?').get(id) as
      ExpenseRow | undefined;
    return row ? toExpenseDto(row) : null;
  }

  /** Expenses in a date range (inclusive), newest first. Optionally for one budget. */
  listExpenses(range: { from?: string; to?: string; budgetId?: number } = {}): ExpenseDto[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (range.budgetId !== undefined) {
      where.push('budget_id = ?');
      params.push(range.budgetId);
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

  /** Sum per budget for a date range. */
  spentByBudget(from: string, to: string): Map<number, number> {
    const rows = this.db
      .prepare(
        `SELECT budget_id, SUM(amount_cents) AS total FROM expense
         WHERE date >= ? AND date <= ? GROUP BY budget_id`,
      )
      .all(from, to) as { budget_id: number; total: number }[];
    return new Map(rows.map((r) => [r.budget_id, r.total]));
  }

  countExpenses(from: string, to: string): number {
    return this.db
      .prepare('SELECT COUNT(*) FROM expense WHERE date >= ? AND date <= ?')
      .pluck()
      .get(from, to) as number;
  }

  /** Budget of the most recently recorded expense, if that budget is still active. */
  lastUsedBudgetId(): number | null {
    const id = this.db
      .prepare(
        `SELECT e.budget_id FROM expense e JOIN budget b ON b.id = e.budget_id
         WHERE b.archived_at IS NULL ORDER BY e.created_at DESC, e.id DESC LIMIT 1`,
      )
      .pluck()
      .get() as number | undefined;
    return id ?? null;
  }

  insertExpense(input: {
    budgetId: number;
    amountCents: number;
    date: string;
    necessity: Necessity;
    note: string | null;
    now: string;
  }): number {
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO expense (budget_id, amount_cents, date, necessity, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.budgetId,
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
        `UPDATE expense SET budget_id = ?, amount_cents = ?, date = ?, necessity = ?, note = ?,
         updated_at = ? WHERE id = ?`,
      )
      .run(e.budgetId, e.amountCents, e.date, e.necessity, e.note, e.updatedAt, id);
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
