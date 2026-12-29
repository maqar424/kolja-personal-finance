import {
  MAX_SUBCATEGORIES,
  budgetForPeriod,
  categoryCreateSchema,
  categoryUpdateSchema,
  comparePeriodKeys,
  isValidPeriodKey,
  periodInfo,
  periodKeyOf,
  periodOf,
  remainingCents,
  sameName,
  shiftPeriodKey,
  subcategoryCreateSchema,
  subcategoryTotals,
  targetForPeriod,
  type CategoryDto,
  type CategoryPeriodDto,
  type CategoryUpdate,
  type SubcategoryDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, notFound, parse } from '../http-error';
import type { CategoryWithHistory } from '../repo';
import { idParams } from './common';

const listQuery = z.object({
  includeArchived: z
    .enum(['0', '1', 'true', 'false'])
    .optional()
    .transform((v) => v === '1' || v === 'true'),
});

const expensesQuery = z.object({ period: z.string().optional() });

const nameTaken = (name: string) =>
  new HttpError(409, `Es gibt schon eine aktive Kategorie mit dem Namen „${name}“.`);

export const categoryRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  const load = (id: number) => {
    const c = ctx.repo.getCategory(id, ctx.today());
    if (!c) throw notFound('Kategorie');
    return c;
  };

  /**
   * Replaces the active subcategories with the given list (see categoryUpdateSchema).
   * Everything is archived first and then restored in the new order, so renames
   * cannot collide with the unique index. A new name that matches an archived
   * subcategory restores it, so its old expenses are linked again.
   */
  const syncSubcategories = (
    category: CategoryWithHistory,
    list: NonNullable<CategoryUpdate['subcategories']>,
  ) => {
    const existing = new Map(category.dto.subcategories.map((s) => [s.id, s]));
    const listedIds = new Set(list.flatMap((s) => (s.id === undefined ? [] : [s.id])));
    for (const id of listedIds) {
      if (!existing.has(id)) {
        throw new HttpError(400, 'Diese Unterkategorie gehört nicht zu der Kategorie.');
      }
    }
    const now = ctx.now().toISOString();
    ctx.repo.archiveActiveSubcategories(category.dto.id, now);
    const restorable = category.dto.subcategories.filter((s) => !listedIds.has(s.id));
    list.forEach((item, i) => {
      const target =
        item.id !== undefined
          ? existing.get(item.id)
          : restorable.find((s) => sameName(s.name, item.name));
      if (target) {
        ctx.repo.updateSubcategory(target.id, {
          name: item.name,
          sort_order: i,
          archived_at: null,
        });
      } else {
        ctx.repo.insertSubcategory(category.dto.id, item.name, i, now);
      }
    });
  };

  app.get('/categories', async (req): Promise<CategoryDto[]> => {
    const { includeArchived } = parse(listQuery, req.query);
    return ctx.repo.listCategories(ctx.today(), { includeArchived }).map((c) => c.dto);
  });

  app.get('/categories/:id', async (req): Promise<CategoryDto> => {
    return load(parse(idParams, req.params).id).dto;
  });

  app.post('/categories', async (req, reply): Promise<CategoryDto> => {
    const input = parse(categoryCreateSchema, req.body);
    if (ctx.repo.activeNameTaken(input.name)) throw nameTaken(input.name);
    const id = ctx.repo.insertCategory({
      name: input.name,
      period: input.period,
      budgetCents: input.budgetCents ?? null,
      color: input.color ?? null,
      icon: input.icon ?? null,
      validFrom: periodOf(input.period, ctx.today()).start,
      createdAt: ctx.now().toISOString(),
      subcategories: (input.subcategories ?? []).map((s) => s.name),
    });
    reply.status(201);
    return load(id).dto;
  });

  app.patch('/categories/:id', async (req): Promise<CategoryDto> => {
    const { id } = parse(idParams, req.params);
    const input = parse(categoryUpdateSchema, req.body);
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
      ctx.repo.updateCategoryFields(id, {
        name: input.name,
        color: input.color,
        icon: input.icon,
        sort_order: input.sortOrder,
        archived_at: restoring ? null : undefined,
      });
      if (input.budgetCents !== undefined && input.budgetCents !== current.dto.budgetCents) {
        // A new budget (or none) applies from the current period on; past periods keep theirs.
        ctx.repo.setBudgetFrom(
          id,
          periodOf(current.dto.period, ctx.today()).start,
          input.budgetCents,
        );
      }
      if (input.subcategories) syncSubcategories(current, input.subcategories);
    });
    return load(id).dto;
  });

  /** Removing a category only archives it; history stays intact. */
  app.delete('/categories/:id', async (req): Promise<CategoryDto> => {
    const { id } = parse(idParams, req.params);
    const current = load(id);
    if (current.dto.archivedAt === null) {
      ctx.repo.updateCategoryFields(id, { archived_at: ctx.now().toISOString() });
    }
    return load(id).dto;
  });

  /**
   * Quick add from the expense form. Returns the existing subcategory if the
   * name is already in use and restores an archived one with that name.
   */
  app.post('/categories/:id/subcategories', async (req, reply): Promise<SubcategoryDto> => {
    const { id } = parse(idParams, req.params);
    const { name } = parse(subcategoryCreateSchema, req.body);
    const category = load(id);
    if (category.dto.archivedAt !== null) {
      throw new HttpError(400, `Die Kategorie „${category.dto.name}“ ist archiviert.`);
    }
    const subs = category.dto.subcategories;
    const active = subs.filter((s) => s.archivedAt === null);
    const same = subs.find((s) => sameName(s.name, name));
    if (same?.archivedAt === null) return same;
    if (active.length >= MAX_SUBCATEGORIES) {
      throw new HttpError(400, `Höchstens ${MAX_SUBCATEGORIES} Unterkategorien pro Kategorie.`);
    }
    const sortOrder = Math.max(-1, ...active.map((s) => s.sortOrder)) + 1;
    let subId: number;
    if (same) {
      ctx.repo.updateSubcategory(same.id, { name, sort_order: sortOrder, archived_at: null });
      subId = same.id;
    } else {
      subId = ctx.repo.insertSubcategory(id, name, sortOrder, ctx.now().toISOString());
    }
    reply.status(201);
    return ctx.repo.getSubcategory(subId)!;
  });

  app.get('/categories/:id/expenses', async (req): Promise<CategoryPeriodDto> => {
    const { id } = parse(idParams, req.params);
    const c = load(id);
    const type = c.dto.period;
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
    const expenses = ctx.repo.listExpenses({ categoryId: id, from: period.start, to: period.end });
    const budget = budgetForPeriod(c.history, period.start);
    const spent = expenses.reduce((s, e) => s + e.amountCents, 0);
    const firstKey = periodKeyOf(type, c.dto.firstPeriodStart);
    const prevKey = shiftPeriodKey(type, key, -1);
    const nextKey = shiftPeriodKey(type, key, 1);
    return {
      category: c.dto,
      period,
      isCurrent: key === currentKey,
      budgetCents: budget,
      spentCents: spent,
      remainingCents: budget === null ? null : remainingCents(budget, spent),
      targetTodayCents: budget === null ? null : targetForPeriod(budget, type, key, today),
      prevKey: comparePeriodKeys(prevKey, firstKey) >= 0 ? prevKey : null,
      nextKey: comparePeriodKeys(nextKey, currentKey) <= 0 ? nextKey : null,
      expenses,
      bySubcategory: subcategoryTotals(expenses, c.dto.subcategories),
    };
  });
};
