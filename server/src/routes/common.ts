import {
  amountForPeriod,
  daysRemainingInclusive,
  periodInfo,
  periodKeyOf,
  remainingCents,
  targetForPeriod,
  type BudgetStatusDto,
} from '@finanz/shared';
import { z } from 'zod';
import type { BudgetWithHistory } from '../repo';

export const idParams = z.object({ id: z.coerce.number().int().positive() });

/** Status of a budget in the period that contains `date`. */
export function budgetStatus(
  b: BudgetWithHistory,
  date: string,
  spentCents: number,
): BudgetStatusDto {
  const key = periodKeyOf(b.dto.period, date);
  const period = periodInfo(b.dto.period, key);
  const amount = amountForPeriod(b.history, period.start) ?? b.dto.amountCents;
  return {
    ...b.dto,
    amountCents: amount,
    periodKey: key,
    periodStart: period.start,
    periodEnd: period.end,
    spentCents,
    remainingCents: remainingCents(amount, spentCents),
    targetTodayCents: targetForPeriod(amount, b.dto.period, key, date),
    daysRemaining: daysRemainingInclusive(b.dto.period, date),
    daysTotal: period.days,
  };
}
