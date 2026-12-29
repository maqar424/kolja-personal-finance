// Zod schemas shared by client and server, plus the API response types.
import { z } from 'zod';
import type { MonthAnalysis, Necessity } from './analysis';
import { duplicateName, type SubcategoryTotal } from './category';
import type { PeriodSummary } from './history';
import type { Cents } from './money';
import { isValidDate, type PeriodInfo, type PeriodType } from './periods';

/** Upper limit for a single amount: 1 000 000 €. */
export const MAX_AMOUNT_CENTS = 100_000_000;
/** Upper limit for subcategories per category, to keep the expense form usable. */
export const MAX_SUBCATEGORIES = 30;

const name = z
  .string()
  .trim()
  .min(1, { error: 'Bitte einen Namen eingeben.' })
  .max(40, { error: 'Der Name darf höchstens 40 Zeichen lang sein.' });
const amountCents = z
  .int({ error: 'Betrag muss in ganzen Cent angegeben werden.' })
  .positive({ error: 'Der Betrag muss größer als 0 sein.' })
  .max(MAX_AMOUNT_CENTS, { error: 'Der Betrag ist zu groß.' });
const color = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, { error: 'Farbe im Format #rrggbb.' })
  .nullable();
const icon = z.string().trim().max(16).nullable();
const date = z.string().refine(isValidDate, { error: 'Ungültiges Datum.' });
const note = z.string().trim().max(500, { error: 'Die Notiz ist zu lang.' }).nullable();
const id = z.int().positive();

/** Subcategory list of a category form, in display order, without duplicate names. */
function subcategoryList<T extends z.ZodType<{ name: string }>>(item: T) {
  return z
    .array(item)
    .max(MAX_SUBCATEGORIES, {
      error: `Höchstens ${MAX_SUBCATEGORIES} Unterkategorien pro Kategorie.`,
    })
    .superRefine((list, ctx) => {
      const dup = duplicateName(list.map((s) => s.name));
      if (dup) ctx.addIssue({ code: 'custom', message: `„${dup}“ steht doppelt in der Liste.` });
    });
}

export const periodTypeSchema = z.enum(['monthly', 'yearly']);

export const necessitySchema = z.union([z.literal(1), z.literal(2), z.literal(3)], {
  // OPEN(O15): necessity is mandatory without default.
  error: 'Bitte angeben, wie notwendig die Ausgabe war.',
});

export const subcategoryCreateSchema = z.strictObject({ name });

export const categoryCreateSchema = z.strictObject({
  name,
  period: periodTypeSchema,
  /** null (or missing) = no budget, the category only tracks spending. */
  budgetCents: amountCents.nullable().optional(),
  color: color.optional(),
  icon: icon.optional(),
  subcategories: subcategoryList(subcategoryCreateSchema).optional(),
});

/** The period is fixed after creation, so it is not part of the update schema. */
export const categoryUpdateSchema = z.strictObject({
  name: name.optional(),
  /** New budget from the current period on; null removes the budget. */
  budgetCents: amountCents.nullable().optional(),
  color: color.optional(),
  icon: icon.optional(),
  sortOrder: z.int().min(0).optional(),
  /** `false` restores an archived category. Archiving is done via DELETE. */
  archived: z.literal(false).optional(),
  /**
   * The complete list of active subcategories in display order. Entries with
   * an id are kept (and renamed), entries without id are added, active
   * subcategories that are missing are archived.
   */
  subcategories: subcategoryList(z.strictObject({ id: id.optional(), name })).optional(),
});

export const expenseCreateSchema = z.strictObject({
  categoryId: id,
  subcategoryId: id.nullable().optional(),
  amountCents,
  necessity: necessitySchema,
  date,
  note: note.optional(),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export const devNoteCreateSchema = z.strictObject({
  text: z.string().trim().min(1, { error: 'Die Notiz ist leer.' }).max(5000),
});

export const devNoteUpdateSchema = z.strictObject({
  text: devNoteCreateSchema.shape.text.optional(),
  status: z.enum(['open', 'done']).optional(),
});

export type CategoryCreate = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;
export type SubcategoryCreate = z.infer<typeof subcategoryCreateSchema>;
export type ExpenseCreate = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdate = z.infer<typeof expenseUpdateSchema>;
export type DevNoteCreate = z.infer<typeof devNoteCreateSchema>;
export type DevNoteUpdate = z.infer<typeof devNoteUpdateSchema>;

// --- API response types -------------------------------------------------------

export interface SubcategoryDto {
  id: number;
  categoryId: number;
  name: string;
  sortOrder: number;
  archivedAt: string | null;
}

export interface CategoryDto {
  id: number;
  name: string;
  period: PeriodType;
  /** Budget of the current period; null if the category has none. */
  budgetCents: Cents | null;
  color: string | null;
  icon: string | null;
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
  /** First day of the first period the category exists in. */
  firstPeriodStart: string;
  /** All subcategories in display order, archived ones included (filter by archivedAt). */
  subcategories: SubcategoryDto[];
}

/** A category in the period that contains the requested date. */
export interface CategoryStatusDto extends CategoryDto {
  /** Budget of this period; null if the category has none. */
  budgetCents: Cents | null;
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  spentCents: Cents;
  /** budget − spent; null without budget. */
  remainingCents: Cents | null;
  /** "Soll-Stand heute"; null without budget. */
  targetTodayCents: Cents | null;
  daysRemaining: number;
  daysTotal: number;
}

export interface OverviewDto {
  date: string;
  monthKey: string;
  monthly: CategoryStatusDto[];
  yearly: CategoryStatusDto[];
  /** Month whose analysis is ready to look at (previous month with expenses). */
  analysisReadyMonth: string | null;
}

export interface ExpenseDto {
  id: number;
  categoryId: number;
  subcategoryId: number | null;
  amountCents: Cents;
  date: string;
  necessity: Necessity;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryPeriodDto {
  category: CategoryDto;
  period: PeriodInfo;
  isCurrent: boolean;
  /** Budget of this period; null if the category had none. */
  budgetCents: Cents | null;
  spentCents: Cents;
  remainingCents: Cents | null;
  targetTodayCents: Cents | null;
  prevKey: string | null;
  nextKey: string | null;
  expenses: ExpenseDto[];
  /** Spending per subcategory in this period. */
  bySubcategory: SubcategoryTotal[];
}

export interface CategoryHistoryDto {
  category: CategoryDto;
  periods: PeriodSummary[];
  /** Completed periods with a budget that were kept. */
  kept: number;
  /** Completed periods with a budget. */
  completed: number;
}

export interface AverageItemDto {
  category: CategoryDto;
  averageCents: Cents | null;
  periodsCounted: number;
  hint: string | null;
}

export interface AveragesDto {
  window: number;
  items: AverageItemDto[];
}

export type AnalysisDto = MonthAnalysis;

export interface DevNoteDto {
  id: number;
  text: string;
  status: 'open' | 'done';
  createdAt: string;
  doneAt: string | null;
}

export interface ApiErrorDto {
  error: string;
  details?: unknown;
}
