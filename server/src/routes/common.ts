import {
  budgetForPeriod,
  daysRemainingInclusive,
  periodInfo,
  periodKeyOf,
  remainingCents,
  targetForPeriod,
  type CategoryStatusDto,
} from '@finanz/shared';
import { z } from 'zod';
import type { CategoryWithHistory } from '../repo';

export const idParams = z.object({ id: z.coerce.number().int().positive() });

/** Status of a category in the period that contains `date`. */
export function categoryStatus(
  c: CategoryWithHistory,
  date: string,
  spentCents: number,
): CategoryStatusDto {
  const key = periodKeyOf(c.dto.period, date);
  const period = periodInfo(c.dto.period, key);
  const budget = budgetForPeriod(c.history, period.start);
  return {
    ...c.dto,
    budgetCents: budget,
    periodKey: key,
    periodStart: period.start,
    periodEnd: period.end,
    spentCents,
    remainingCents: budget === null ? null : remainingCents(budget, spentCents),
    targetTodayCents: budget === null ? null : targetForPeriod(budget, c.dto.period, key, date),
    daysRemaining: daysRemainingInclusive(c.dto.period, date),
    daysTotal: period.days,
  };
}
