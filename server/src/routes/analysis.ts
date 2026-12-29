import {
  activePeriodRange,
  analyzeMonth,
  budgetForPeriod,
  comparePeriodKeys,
  isValidPeriodKey,
  periodInfo,
  periodKeyOf,
  shiftPeriodKey,
  type AnalysisCategory,
  type AnalysisDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { AppContext } from '../context';
import { HttpError } from '../http-error';

export const analysisRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  app.get<{ Params: { month: string } }>('/analysis/:month', async (req): Promise<AnalysisDto> => {
    const { month } = req.params;
    if (!isValidPeriodKey('monthly', month)) {
      throw new HttpError(400, 'Monat im Format JJJJ-MM angeben, z. B. 2026-11.');
    }
    const today = ctx.today();
    const info = periodInfo('monthly', month);
    const expenses = ctx.repo.listExpenses({ from: info.start, to: info.end });
    const idsWithExpenses = new Set(expenses.map((e) => e.categoryId));

    const categories: AnalysisCategory[] = [];
    for (const c of ctx.repo.listCategories(today, { includeArchived: true })) {
      const range = activePeriodRange(
        { period: c.dto.period, budgetHistory: c.history, archivedAt: c.dto.archivedAt },
        today,
      );
      const key = periodKeyOf(c.dto.period, info.start);
      const active =
        range !== null &&
        comparePeriodKeys(key, range.first) >= 0 &&
        comparePeriodKeys(key, range.last) <= 0;
      if (!active && !idsWithExpenses.has(c.dto.id)) continue;
      categories.push({
        id: c.dto.id,
        name: c.dto.name,
        period: c.dto.period,
        archived: c.dto.archivedAt !== null,
        active,
        budgetCents:
          c.dto.period === 'monthly' && active ? budgetForPeriod(c.history, info.start) : null,
        subcategories: c.dto.subcategories,
      });
    }

    const prevKey = shiftPeriodKey('monthly', month, -1);
    const prev = periodInfo('monthly', prevKey);
    const prevExpenses = ctx.repo.listExpenses({ from: prev.start, to: prev.end });

    return analyzeMonth(
      expenses,
      categories,
      { month: prevKey, expenses: prevExpenses },
      {
        month,
        today,
      },
    );
  });
};
