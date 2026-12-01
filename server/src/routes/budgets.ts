import {
  budgetCreateSchema,
  budgetUpdateSchema,
  isValidPeriodKey,
  periodInfo,
  periodKeyOf,
  periodOf,
  remainingCents,
  shiftPeriodKey,
  targetForPeriod,
  amountForPeriod,
  comparePeriodKeys,
  type BudgetDto,
  type BudgetPeriodDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, notFound, parse } from '../http-error';
import { idParams } from './common';

const listQuery = z.object({
  includeArchived: z
    .enum(['0', '1', 'true', 'false'])
    .optional()
    .transform((v) => v === '1' || v === 'true'),
});

const expensesQuery = z.object({ period: z.string().optional() });

const nameTaken = (name: string) =>
  new HttpError(409, `Es gibt schon ein aktives Budget mit dem Namen „${name}“.`);

export const budgetRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  const load = (id: number) => {
    const b = ctx.repo.getBudget(id, ctx.today());
    if (!b) throw notFound('Budget');
    return b;
  };

  app.get('/budgets', async (req): Promise<BudgetDto[]> => {
    const { includeArchived } = parse(listQuery, req.query);
    return ctx.repo.listBudgets(ctx.today(), { includeArchived }).map((b) => b.dto);
  });

  app.get('/budgets/:id', async (req): Promise<BudgetDto> => {
    return load(parse(idParams, req.params).id).dto;
  });

  app.post('/budgets', async (req, reply): Promise<BudgetDto> => {
    const input = parse(budgetCreateSchema, req.body);
    if (ctx.repo.activeNameTaken(input.name)) throw nameTaken(input.name);
    const id = ctx.repo.insertBudget({
      name: input.name,
      period: input.period,
      amountCents: input.amountCents,
      color: input.color ?? null,
      icon: input.icon ?? null,
      validFrom: periodOf(input.period, ctx.today()).start,
      createdAt: ctx.now().toISOString(),
    });
    reply.status(201);
    return load(id).dto;
  });

  app.patch('/budgets/:id', async (req): Promise<BudgetDto> => {
    const { id } = parse(idParams, req.params);
    const input = parse(budgetUpdateSchema, req.body);
    const current = load(id);
    const restoring = input.archived === false && current.dto.archivedAt !== null;
    const willBeActive = current.dto.archivedAt === null || restoring;
    const name = input.name ?? current.dto.name;
    if (
      willBeActive &&
      (input.name !== undefined || restoring) &&
      ctx.repo.activeNameTaken(name, id)
    ) {
      throw nameTaken(name);
    }

    ctx.repo.transaction(() => {
      ctx.repo.updateBudgetFields(id, {
        name: input.name,
        color: input.color,
        icon: input.icon,
        sort_order: input.sortOrder,
        archived_at: restoring ? null : undefined,
        amount_cents: input.amountCents,
      });
      if (input.amountCents !== undefined && input.amountCents !== current.dto.amountCents) {
        // A new amount applies from the current period on; past periods keep theirs.
        ctx.repo.setAmountFrom(
          id,
          periodOf(current.dto.period, ctx.today()).start,
          input.amountCents,
        );
      }
    });
    return load(id).dto;
  });

  /** Removing a budget only archives it; history stays intact. */
  app.delete('/budgets/:id', async (req): Promise<BudgetDto> => {
    const { id } = parse(idParams, req.params);
    const current = load(id);
    if (current.dto.archivedAt === null) {
      ctx.repo.updateBudgetFields(id, { archived_at: ctx.now().toISOString() });
    }
    return load(id).dto;
  });

  app.get('/budgets/:id/expenses', async (req): Promise<BudgetPeriodDto> => {
    const { id } = parse(idParams, req.params);
    const b = load(id);
    const type = b.dto.period;
    const today = ctx.today();
    const currentKey = periodKeyOf(type, today);
    const key = parse(expensesQuery, req.query).period ?? currentKey;
    if (!isValidPeriodKey(type, key)) {
      throw new HttpError(
        400,
        type === 'monthly'
          ? 'Periode im Format JJJJ-MM angeben.'
          : 'Periode im Format JJJJ angeben.',
      );
    }
    const period = periodInfo(type, key);
    const expenses = ctx.repo.listExpenses({ budgetId: id, from: period.start, to: period.end });
    const amount = amountForPeriod(b.history, period.start) ?? 0;
    const spent = expenses.reduce((s, e) => s + e.amountCents, 0);
    const firstKey = periodKeyOf(type, b.dto.firstPeriodStart);
    const prevKey = shiftPeriodKey(type, key, -1);
    const nextKey = shiftPeriodKey(type, key, 1);
    return {
      budget: b.dto,
      period,
      isCurrent: key === currentKey,
      amountCents: amount,
      spentCents: spent,
      remainingCents: remainingCents(amount, spent),
      targetTodayCents: targetForPeriod(amount, type, key, today),
      prevKey: comparePeriodKeys(prevKey, firstKey) >= 0 ? prevKey : null,
      nextKey: comparePeriodKeys(nextKey, currentKey) <= 0 ? nextKey : null,
      expenses,
    };
  });
};
