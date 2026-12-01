import {
  activePeriodRange,
  amountForPeriod,
  analyzeMonth,
  comparePeriodKeys,
  isValidPeriodKey,
  periodInfo,
  periodKeyOf,
  shiftPeriodKey,
  type AnalysisBudget,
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
    const budgetIdsWithExpenses = new Set(expenses.map((e) => e.budgetId));

    const budgets: AnalysisBudget[] = [];
    for (const b of ctx.repo.listBudgets(today, { includeArchived: true })) {
      const range = activePeriodRange(
        { period: b.dto.period, amountHistory: b.history, archivedAt: b.dto.archivedAt },
        today,
      );
      const key = periodKeyOf(b.dto.period, info.start);
      const active =
        range !== null &&
        comparePeriodKeys(key, range.first) >= 0 &&
        comparePeriodKeys(key, range.last) <= 0;
      if (!active && !budgetIdsWithExpenses.has(b.dto.id)) continue;
      budgets.push({
        id: b.dto.id,
        name: b.dto.name,
        period: b.dto.period,
        archived: b.dto.archivedAt !== null,
        plannedCents:
          b.dto.period === 'monthly' && active ? amountForPeriod(b.history, info.start) : null,
      });
    }

    const prevKey = shiftPeriodKey('monthly', month, -1);
    const prev = periodInfo('monthly', prevKey);
    const prevExpenses = ctx.repo.listExpenses({ from: prev.start, to: prev.end });

    return analyzeMonth(
      expenses,
      budgets,
      { month: prevKey, expenses: prevExpenses },
      {
        month,
        today,
      },
    );
  });
};
