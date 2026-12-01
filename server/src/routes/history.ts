import {
  AVERAGE_WINDOWS,
  DEFAULT_AVERAGE_WINDOW,
  averageHint,
  averageSpent,
  isValidPeriodKey,
  keptCount,
  periodSummaries,
  type AveragesDto,
  type BudgetHistoryDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, parse } from '../http-error';

const historyQuery = z.object({
  budgetId: z.coerce.number().int().positive().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

const averagesQuery = z.object({
  months: z.coerce
    .number()
    .refine((n) => (AVERAGE_WINDOWS as readonly number[]).includes(n), {
      error: 'Zeitraum muss 3, 6 oder 12 sein.',
    })
    .optional(),
});

export const historyRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  app.get('/history', async (req): Promise<BudgetHistoryDto[]> => {
    const q = parse(historyQuery, req.query);
    const today = ctx.today();
    let budgets = ctx.repo.listBudgets(today, { includeArchived: true });
    if (q.budgetId !== undefined) {
      budgets = budgets.filter((b) => b.dto.id === q.budgetId);
      if (budgets.length === 0) throw new HttpError(404, 'Budget nicht gefunden.');
    }
    return budgets.map((b) => {
      const type = b.dto.period;
      for (const key of [q.from, q.to]) {
        if (key !== undefined && !isValidPeriodKey(type, key)) {
          throw new HttpError(400, `Ungültige Periode „${key}“ für ${b.dto.name}.`);
        }
      }
      const expenses = ctx.repo.listExpenses({ budgetId: b.dto.id });
      const periods = periodSummaries(
        { period: type, amountHistory: b.history, archivedAt: b.dto.archivedAt },
        expenses,
        today,
        { from: q.from, to: q.to },
      );
      return { budget: b.dto, periods, ...keptCount(periods) };
    });
  });

  app.get('/averages', async (req): Promise<AveragesDto> => {
    const window = parse(averagesQuery, req.query).months ?? DEFAULT_AVERAGE_WINDOW;
    const today = ctx.today();
    const items = ctx.repo
      .listBudgets(today, { includeArchived: true })
      .map((b) => {
        const expenses = ctx.repo.listExpenses({ budgetId: b.dto.id });
        const avg = averageSpent(
          { period: b.dto.period, amountHistory: b.history, archivedAt: b.dto.archivedAt },
          expenses,
          window,
          today,
        );
        const archived = b.dto.archivedAt !== null;
        return {
          budget: b.dto,
          averageCents: avg.averageCents,
          periodsCounted: avg.periodsCounted,
          hint: archived ? null : averageHint(avg.averageCents, b.dto.amountCents),
        };
      })
      // Archived budgets only appear if they still contribute periods.
      .filter((item) => item.budget.archivedAt === null || item.periodsCounted > 0);
    return { window, items };
  });
};
