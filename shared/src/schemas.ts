// Zod schemas shared by client and server, plus the API response types.
import { z } from 'zod';
import type { MonthAnalysis, Necessity } from './analysis';
import type { PeriodSummary } from './history';
import type { Cents } from './money';
import { isValidDate, type PeriodInfo, type PeriodType } from './periods';

/** Upper limit for a single amount: 1 000 000 €. */
export const MAX_AMOUNT_CENTS = 100_000_000;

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

export const periodTypeSchema = z.enum(['monthly', 'yearly']);

export const necessitySchema = z.union([z.literal(1), z.literal(2), z.literal(3)], {
  // OPEN(O15): necessity is mandatory without default.
  error: 'Bitte angeben, wie notwendig die Ausgabe war.',
});

export const budgetCreateSchema = z.strictObject({
  name,
  period: periodTypeSchema,
  amountCents,
  color: color.optional(),
  icon: icon.optional(),
});

/** The period is fixed after creation, so it is not part of the update schema. */
export const budgetUpdateSchema = z.strictObject({
  name: name.optional(),
  amountCents: amountCents.optional(),
  color: color.optional(),
  icon: icon.optional(),
  sortOrder: z.int().min(0).optional(),
  /** `false` restores an archived budget. Archiving is done via DELETE. */
  archived: z.literal(false).optional(),
});

export const expenseCreateSchema = z.strictObject({
  budgetId: z.int().positive(),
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

export type BudgetCreate = z.infer<typeof budgetCreateSchema>;
export type BudgetUpdate = z.infer<typeof budgetUpdateSchema>;
export type ExpenseCreate = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdate = z.infer<typeof expenseUpdateSchema>;
export type DevNoteCreate = z.infer<typeof devNoteCreateSchema>;
export type DevNoteUpdate = z.infer<typeof devNoteUpdateSchema>;

// --- API response types -------------------------------------------------------

export interface BudgetDto {
  id: number;
  name: string;
  period: PeriodType;
  /** Amount valid for the current period. */
  amountCents: Cents;
  color: string | null;
  icon: string | null;
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
  /** First day of the first period the budget exists in. */
  firstPeriodStart: string;
}

export interface BudgetStatusDto extends BudgetDto {
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  spentCents: Cents;
  remainingCents: Cents;
  targetTodayCents: Cents;
  daysRemaining: number;
  daysTotal: number;
}

export interface OverviewDto {
  date: string;
  monthKey: string;
  monthly: BudgetStatusDto[];
  yearly: BudgetStatusDto[];
  lastUsedBudgetId: number | null;
  /** Month whose analysis is ready to look at (previous month with expenses). */
  analysisReadyMonth: string | null;
}

export interface ExpenseDto {
  id: number;
  budgetId: number;
  amountCents: Cents;
  date: string;
  necessity: Necessity;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPeriodDto {
  budget: BudgetDto;
  period: PeriodInfo;
  isCurrent: boolean;
  amountCents: Cents;
  spentCents: Cents;
  remainingCents: Cents;
  targetTodayCents: Cents;
  prevKey: string | null;
  nextKey: string | null;
  expenses: ExpenseDto[];
}

export interface BudgetHistoryDto {
  budget: BudgetDto;
  periods: PeriodSummary[];
  kept: number;
  completed: number;
}

export interface AverageItemDto {
  budget: BudgetDto;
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
