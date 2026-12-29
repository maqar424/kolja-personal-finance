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
  /**
   * Checks that the category exists, is active and already existed on that
   * date, and that the subcategory (if any) belongs to it and is active. When
   * editing, the expense may stay in its archived category or subcategory.
   */
  const check = (
    next: { categoryId: number; subcategoryId: number | null; date: string },
    current?: ExpenseDto,
  ) => {
    const c = ctx.repo.getCategory(next.categoryId, ctx.today());
    if (!c) throw new HttpError(400, 'Diese Kategorie gibt es nicht.');
    if (c.dto.archivedAt !== null && next.categoryId !== current?.categoryId) {
      throw new HttpError(400, `Die Kategorie „${c.dto.name}“ ist archiviert.`);
    }
    if (next.date < c.dto.firstPeriodStart) {
      throw new HttpError(
        400,
        `Die Kategorie „${c.dto.name}“ gibt es erst ab dem ${formatDate(c.dto.firstPeriodStart)}.`,
      );
    }
    if (next.subcategoryId === null) return;
    const sub = c.dto.subcategories.find((s) => s.id === next.subcategoryId);
    if (!sub) {
      throw new HttpError(400, `Diese Unterkategorie gehört nicht zu „${c.dto.name}“.`);
    }
    if (sub.archivedAt !== null && sub.id !== current?.subcategoryId) {
      throw new HttpError(400, `Die Unterkategorie „${sub.name}“ ist archiviert.`);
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
    const subcategoryId = input.subcategoryId ?? null;
    check({ categoryId: input.categoryId, subcategoryId, date: input.date });
    const id = ctx.repo.insertExpense({
      categoryId: input.categoryId,
      subcategoryId,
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
    const categoryId = input.categoryId ?? current.categoryId;
    const next = {
      categoryId,
      // A subcategory belongs to one category, so moving the expense clears it.
      subcategoryId:
        input.subcategoryId !== undefined
          ? input.subcategoryId
          : categoryId === current.categoryId
            ? current.subcategoryId
            : null,
      amountCents: input.amountCents ?? current.amountCents,
      date: input.date ?? current.date,
      necessity: input.necessity ?? current.necessity,
      note: input.note === undefined ? current.note : input.note || null,
      updatedAt: ctx.now().toISOString(),
    };
    check(next, current);
    ctx.repo.updateExpense(id, next);
    return load(id);
  });

  app.delete('/expenses/:id', async (req, reply) => {
    const { id } = parse(idParams, req.params);
    if (!ctx.repo.deleteExpense(id)) throw notFound('Ausgabe');
    return reply.status(204).send();
  });
};
