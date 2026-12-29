import {
  AVERAGE_WINDOWS,
  DEFAULT_AVERAGE_WINDOW,
  averageHint,
  averageSpent,
  isValidPeriodKey,
  keptCount,
  periodSummaries,
  type AveragesDto,
  type CategoryHistoryDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, parse } from '../http-error';

const historyQuery = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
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
  app.get('/history', async (req): Promise<CategoryHistoryDto[]> => {
    const q = parse(historyQuery, req.query);
    const today = ctx.today();
    let categories = ctx.repo.listCategories(today, { includeArchived: true });
    if (q.categoryId !== undefined) {
      categories = categories.filter((c) => c.dto.id === q.categoryId);
      if (categories.length === 0) throw new HttpError(404, 'Kategorie nicht gefunden.');
    }
    return categories.map((c) => {
      const type = c.dto.period;
      for (const key of [q.from, q.to]) {
        if (key !== undefined && !isValidPeriodKey(type, key)) {
          throw new HttpError(400, `Ungültige Periode „${key}“ für ${c.dto.name}.`);
        }
      }
      const expenses = ctx.repo.listExpenses({ categoryId: c.dto.id });
      const periods = periodSummaries(
        { period: type, budgetHistory: c.history, archivedAt: c.dto.archivedAt },
        expenses,
        today,
        { from: q.from, to: q.to },
      );
      return { category: c.dto, periods, ...keptCount(periods) };
    });
  });

  app.get('/averages', async (req): Promise<AveragesDto> => {
    const window = parse(averagesQuery, req.query).months ?? DEFAULT_AVERAGE_WINDOW;
    const today = ctx.today();
    const items = ctx.repo
      .listCategories(today, { includeArchived: true })
      .map((c) => {
        const expenses = ctx.repo.listExpenses({ categoryId: c.dto.id });
        const avg = averageSpent(
          { period: c.dto.period, budgetHistory: c.history, archivedAt: c.dto.archivedAt },
          expenses,
          window,
          today,
        );
        const archived = c.dto.archivedAt !== null;
        return {
          category: c.dto,
          averageCents: avg.averageCents,
          periodsCounted: avg.periodsCounted,
          hint: archived ? null : averageHint(avg.averageCents, c.dto.budgetCents),
        };
      })
      // Archived categories only appear if they still contribute periods.
      .filter((item) => item.category.archivedAt === null || item.periodsCounted > 0);
    return { window, items };
  });
};
