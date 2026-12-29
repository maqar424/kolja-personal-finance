import type { Cents } from './money';
import { daysRemainingInclusive, periodInfo, periodOf, type PeriodType } from './periods';

/**
 * One entry of a category's budget over time. It applies from `validFrom` until
 * the next entry. `amountCents` null means the category has no budget then.
 */
export interface BudgetEntry {
  /** First day of the period from which on the entry applies ('YYYY-MM-DD'). */
  validFrom: string;
  amountCents: Cents | null;
}

/** The entry that applies to the period starting at `periodStart`, or null before the first entry. */
function entryForPeriod(history: readonly BudgetEntry[], periodStart: string): BudgetEntry | null {
  let best: BudgetEntry | null = null;
  for (const entry of history) {
    if (entry.validFrom <= periodStart && (!best || entry.validFrom > best.validFrom)) {
      best = entry;
    }
  }
  return best;
}

/**
 * Budget for the period that starts at `periodStart`, taken from the budget
 * history. Null if the category had no budget then (or did not exist yet).
 */
export function budgetForPeriod(
  history: readonly BudgetEntry[],
  periodStart: string,
): Cents | null {
  return entryForPeriod(history, periodStart)?.amountCents ?? null;
}

/** First period start of the history, i.e. the first period the category exists in. */
export function firstValidFrom(history: readonly BudgetEntry[]): string | null {
  let first: string | null = null;
  for (const entry of history) {
    if (first === null || entry.validFrom < first) first = entry.validFrom;
  }
  return first;
}

/** Remaining = planned − spent. May become negative (overdrawn). */
export function remainingCents(amountCents: Cents, spentCents: Cents): Cents {
  return amountCents - spentCents;
}

/**
 * Target for today ("Soll-Stand heute"): how much should still be left if the
 * budget were spent evenly. amount × (remaining days incl. today / days of period),
 * rounded to whole cents.
 */
export function targetTodayCents(amountCents: Cents, type: PeriodType, date: string): Cents {
  const period = periodOf(type, date);
  const remainingDays = daysRemainingInclusive(type, date);
  return Math.round((amountCents * remainingDays) / period.days);
}

/** Target value for an arbitrary period key: full amount before, 0 after the period. */
export function targetForPeriod(
  amountCents: Cents,
  type: PeriodType,
  periodKey: string,
  today: string,
): Cents {
  const p = periodInfo(type, periodKey);
  if (today < p.start) return amountCents;
  if (today > p.end) return 0;
  return targetTodayCents(amountCents, type, today);
}

export type FillLevel = 'good' | 'warn' | 'bad' | 'over';

/** Ratio remaining / target at which the fill bar turns from green to yellow. */
export const FILL_WARN_RATIO = 0.9;
/** Ratio remaining / target below which the fill bar is red. */
export const FILL_BAD_RATIO = 0.6;

/**
 * Colour level of the fill bar, based on the remaining amount relative to the
 * target for today.
 */
export function fillLevel(remaining: Cents, target: Cents): FillLevel {
  if (remaining < 0) return 'over';
  if (target <= 0) return remaining >= 0 ? 'good' : 'over';
  const ratio = remaining / target;
  if (ratio >= FILL_WARN_RATIO) return 'good';
  if (ratio >= FILL_BAD_RATIO) return 'warn';
  return 'bad';
}
