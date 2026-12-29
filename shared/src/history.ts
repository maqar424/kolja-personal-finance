import { budgetForPeriod, firstValidFrom, type BudgetEntry } from './budget';
import { formatEuroShort, type Cents } from './money';
import {
  berlinDate,
  comparePeriodKeys,
  periodInfo,
  periodKeyOf,
  periodKeysBetween,
  shiftPeriodKey,
  type PeriodKey,
  type PeriodType,
} from './periods';

export interface HistoryCategory {
  period: PeriodType;
  budgetHistory: readonly BudgetEntry[];
  /** ISO timestamp of archiving, or null if active. */
  archivedAt: string | null;
}

export interface HistoryExpense {
  date: string;
  amountCents: Cents;
}

/**
 * 'running' for the current period. Completed periods are 'kept' or 'over'
 * if the category had a budget then, otherwise 'none'.
 */
export type PeriodStatus = 'kept' | 'over' | 'running' | 'none';

export interface PeriodSummary {
  key: PeriodKey;
  start: string;
  end: string;
  /** Budget of the period, null if the category had none then. */
  budgetCents: Cents | null;
  spentCents: Cents;
  /** budget − spent: positive = left over, negative = overdrawn; null without budget. */
  diffCents: Cents | null;
  status: PeriodStatus;
}

/** First and last period key in which the category was active (last is capped at today). */
export function activePeriodRange(
  category: HistoryCategory,
  today: string,
): { first: PeriodKey; last: PeriodKey } | null {
  const first = firstValidFrom(category.budgetHistory);
  if (!first) return null;
  const current = periodKeyOf(category.period, today);
  let last = current;
  if (category.archivedAt) {
    const archivedKey = periodKeyOf(category.period, berlinDate(new Date(category.archivedAt)));
    if (comparePeriodKeys(archivedKey, last) < 0) last = archivedKey;
  }
  const firstKey = periodKeyOf(category.period, first);
  if (comparePeriodKeys(firstKey, last) > 0) return null;
  return { first: firstKey, last };
}

/** Sum of expenses per period key. */
export function spentByPeriod(
  type: PeriodType,
  expenses: readonly HistoryExpense[],
): Map<PeriodKey, Cents> {
  const map = new Map<PeriodKey, Cents>();
  for (const e of expenses) {
    const key = periodKeyOf(type, e.date);
    map.set(key, (map.get(key) ?? 0) + e.amountCents);
  }
  return map;
}

/**
 * Budget/spent/difference for every period in which the category was active,
 * oldest first. Budgets come from the budget history, so a later change does
 * not alter past periods.
 */
export function periodSummaries(
  category: HistoryCategory,
  expenses: readonly HistoryExpense[],
  today: string,
  range: { from?: PeriodKey; to?: PeriodKey } = {},
): PeriodSummary[] {
  const active = activePeriodRange(category, today);
  if (!active) return [];
  const from =
    range.from && comparePeriodKeys(range.from, active.first) > 0 ? range.from : active.first;
  const to = range.to && comparePeriodKeys(range.to, active.last) < 0 ? range.to : active.last;
  const current = periodKeyOf(category.period, today);
  const spent = spentByPeriod(category.period, expenses);

  return periodKeysBetween(category.period, from, to).map((key) => {
    const info = periodInfo(category.period, key);
    const budgetCents = budgetForPeriod(category.budgetHistory, info.start);
    const spentCents = spent.get(key) ?? 0;
    const diffCents = budgetCents === null ? null : budgetCents - spentCents;
    const status: PeriodStatus =
      key === current ? 'running' : diffCents === null ? 'none' : diffCents >= 0 ? 'kept' : 'over';
    return { key, start: info.start, end: info.end, budgetCents, spentCents, diffCents, status };
  });
}

/** "X von Y Perioden eingehalten" – only completed periods with a budget count. */
export function keptCount(summaries: readonly PeriodSummary[]): {
  kept: number;
  completed: number;
} {
  const completed = summaries.filter((s) => s.status === 'kept' || s.status === 'over');
  return { kept: completed.filter((s) => s.status === 'kept').length, completed: completed.length };
}

export const AVERAGE_WINDOWS = [3, 6, 12] as const;
export type AverageWindow = (typeof AVERAGE_WINDOWS)[number];
export const DEFAULT_AVERAGE_WINDOW: AverageWindow = 6;

export interface AverageResult {
  /** Mean of actual spending, rounded to cents; null if no completed period counts. */
  averageCents: Cents | null;
  /** Number of periods that went into the average. */
  periodsCounted: number;
  periodKeys: PeriodKey[];
}

/**
 * Average of actual spending over the last `window` completed periods.
 * The current period never counts; periods before the category was created
 * (and after it was archived) do not count either. Works with and without budget.
 */
export function averageSpent(
  category: HistoryCategory,
  expenses: readonly HistoryExpense[],
  window: number,
  today: string,
): AverageResult {
  const active = activePeriodRange(category, today);
  if (!active || window <= 0) return { averageCents: null, periodsCounted: 0, periodKeys: [] };
  const current = periodKeyOf(category.period, today);
  const spent = spentByPeriod(category.period, expenses);
  const periodKeys: PeriodKey[] = [];
  for (let i = 1; i <= window; i++) {
    const key = shiftPeriodKey(category.period, current, -i);
    if (comparePeriodKeys(key, active.first) < 0) break;
    if (comparePeriodKeys(key, active.last) > 0) continue;
    periodKeys.push(key);
  }
  if (periodKeys.length === 0) return { averageCents: null, periodsCounted: 0, periodKeys };
  const total = periodKeys.reduce((sum, k) => sum + (spent.get(k) ?? 0), 0);
  return {
    averageCents: Math.round(total / periodKeys.length),
    periodsCounted: periodKeys.length,
    periodKeys: periodKeys.reverse(),
  };
}

/** Relative deviation of the average from the budget above which a hint is shown. */
export const AVERAGE_HINT_THRESHOLD = 0.2;

/**
 * Friendly hint if the average spending differs clearly from the budget.
 * Only a hint, the budget is never adjusted automatically. No hint without budget.
 */
export function averageHint(
  averageCents: Cents | null,
  budgetCents: Cents | null,
  threshold = AVERAGE_HINT_THRESHOLD,
): string | null {
  if (averageCents === null || budgetCents === null || budgetCents <= 0) return null;
  const deviation = (averageCents - budgetCents) / budgetCents;
  if (Math.abs(deviation) <= threshold) return null;
  const avgRounded = Math.round(averageCents / 100) * 100;
  return `Du gibst im Schnitt ${formatEuroShort(avgRounded)} aus, geplant sind ${formatEuroShort(budgetCents)}.`;
}
