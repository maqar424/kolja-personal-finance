import {
  expenseCreateSchema,
  expenseUpdateSchema,
  formatDate,
  type ExpenseDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { AppContext } from '../context';
import { HttpError, notFound, parse } from '../http-error';
import { idParams } from './common';

export const expenseRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  /** Checks that the budget exists, is active and already existed on that date. */
  const checkBudget = (budgetId: number, date: string, allowArchivedId?: number) => {
    const b = ctx.repo.getBudget(budgetId, ctx.today());
    if (!b) throw new HttpError(400, 'Dieses Budget gibt es nicht.');
    if (b.dto.archivedAt !== null && budgetId !== allowArchivedId) {
      throw new HttpError(400, `Das Budget „${b.dto.name}“ ist archiviert.`);
    }
    if (date < b.dto.firstPeriodStart) {
      throw new HttpError(
        400,
        `Das Budget „${b.dto.name}“ gibt es erst ab dem ${formatDate(b.dto.firstPeriodStart)}.`,
      );
    }
  };

  const load = (id: number) => {
    const e = ctx.repo.getExpense(id);
    if (!e) throw notFound('Ausgabe');
    return e;
  };

  app.get('/expenses/:id', async (req): Promise<ExpenseDto> => {
    return load(parse(idParams, req.params).id);
  });

  app.post('/expenses', async (req, reply): Promise<ExpenseDto> => {
    const input = parse(expenseCreateSchema, req.body);
    checkBudget(input.budgetId, input.date);
    const id = ctx.repo.insertExpense({
      budgetId: input.budgetId,
      amountCents: input.amountCents,
      date: input.date,
      necessity: input.necessity,
      note: input.note || null,
      now: ctx.now().toISOString(),
    });
    reply.status(201);
    return load(id);
  });

  app.patch('/expenses/:id', async (req): Promise<ExpenseDto> => {
    const { id } = parse(idParams, req.params);
    const input = parse(expenseUpdateSchema, req.body);
    const current = load(id);
    const next = {
      budgetId: input.budgetId ?? current.budgetId,
      amountCents: input.amountCents ?? current.amountCents,
      date: input.date ?? current.date,
      necessity: input.necessity ?? current.necessity,
      note: input.note === undefined ? current.note : input.note || null,
      updatedAt: ctx.now().toISOString(),
    };
    // Editing an expense of an archived budget is fine as long as it stays there.
    checkBudget(next.budgetId, next.date, current.budgetId);
    ctx.repo.updateExpense(id, next);
    return load(id);
  });

  app.delete('/expenses/:id', async (req, reply) => {
    const { id } = parse(idParams, req.params);
    if (!ctx.repo.deleteExpense(id)) throw notFound('Ausgabe');
    return reply.status(204).send();
  });
};
