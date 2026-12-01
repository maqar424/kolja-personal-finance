import {
  isValidDate,
  periodInfo,
  periodKeyOf,
  periodOf,
  shiftPeriodKey,
  type OverviewDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { parse } from '../http-error';
import { budgetStatus } from './common';

const query = z.object({
  date: z.string().refine(isValidDate, { error: 'Ungültiges Datum.' }).optional(),
});

export const overviewRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  app.get('/overview', async (req): Promise<OverviewDto> => {
    const date = parse(query, req.query).date ?? ctx.today();
    const budgets = ctx.repo.listBudgets(date);
    const month = periodOf('monthly', date);
    const year = periodOf('yearly', date);
    const spentMonth = ctx.repo.spentByBudget(month.start, month.end);
    const spentYear = ctx.repo.spentByBudget(year.start, year.end);

    const monthly = budgets
      .filter((b) => b.dto.period === 'monthly')
      .map((b) => budgetStatus(b, date, spentMonth.get(b.dto.id) ?? 0));
    const yearly = budgets
      .filter((b) => b.dto.period === 'yearly')
      .map((b) => budgetStatus(b, date, spentYear.get(b.dto.id) ?? 0));

    // OPEN(O18): the analysis hint for the previous month shows from the 1st of
    // the following month on (if that month had any expenses); the client
    // hides it once it was opened or dismissed.
    const prevKey = shiftPeriodKey('monthly', periodKeyOf('monthly', date), -1);
    const prev = periodInfo('monthly', prevKey);
    const analysisReadyMonth = ctx.repo.countExpenses(prev.start, prev.end) > 0 ? prevKey : null;

    return {
      date,
      monthKey: month.key,
      monthly,
      yearly,
      lastUsedBudgetId: ctx.repo.lastUsedBudgetId(),
      analysisReadyMonth,
    };
  });
};
