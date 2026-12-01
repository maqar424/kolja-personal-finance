import { formatEuro, type Cents } from './money';
import { monthName, periodKeyOf, type PeriodKey, type PeriodType } from './periods';

export type Necessity = 1 | 2 | 3;

export const NECESSITY_LEVELS: readonly Necessity[] = [1, 2, 3];

export const NECESSITY_LABELS: Record<Necessity, string> = {
  1: 'überhaupt nicht notwendig',
  2: 'okay',
  3: 'sehr notwendig',
};

export const NECESSITY_EMOJI: Record<Necessity, string> = {
  1: '🙈',
  2: '👌',
  3: '✅',
};

// --- Thresholds for the monthly grade ("Ampel"), easy to adjust ---------------

/** Up to this share of "not necessary" spending (by amount) a month can be green. */
export const GRADE_GREEN_MAX_UNNECESSARY_SHARE = 0.15;
/** Above this share of "not necessary" spending (by amount) a month is red. */
export const GRADE_RED_MIN_UNNECESSARY_SHARE = 0.3;
/** From this number of overdrawn monthly budgets on, a month is red. */
export const GRADE_RED_MIN_BUDGETS_OVER = 2;
/** Number of "not necessary" items listed. */
export const TOP_UNNECESSARY_COUNT = 5;

export interface AnalysisExpense {
  id: number;
  budgetId: number;
  amountCents: Cents;
  date: string;
  necessity: Necessity;
  note: string | null;
}

export interface AnalysisBudget {
  id: number;
  name: string;
  period: PeriodType;
  archived: boolean;
  /** Planned amount for the analysed month (monthly budgets); null if not active then. */
  plannedCents: Cents | null;
}

export interface PrevMonthInput {
  month: PeriodKey;
  expenses: readonly Pick<AnalysisExpense, 'amountCents' | 'necessity'>[];
}

export interface MonthlyBudgetResult {
  budgetId: number;
  name: string;
  archived: boolean;
  plannedCents: Cents;
  spentCents: Cents;
  diffCents: Cents;
  kept: boolean;
}

export interface YearlyBudgetResult {
  budgetId: number;
  name: string;
  archived: boolean;
  spentCents: Cents;
}

export interface NecessityShare {
  level: Necessity;
  amountCents: Cents;
  count: number;
  /** Share of the total amount, 0..1. */
  shareByAmount: number;
  /** Share of the number of expenses, 0..1. */
  shareByCount: number;
}

export interface TopItem {
  id: number;
  date: string;
  budgetId: number;
  budgetName: string;
  amountCents: Cents;
  note: string | null;
}

export interface MonthComparison {
  prevMonth: PeriodKey;
  totalCents: Cents;
  prevTotalCents: Cents;
  totalDiffCents: Cents;
  /** Rounded percentages, so the difference matches what the user sees. */
  unnecessaryPercent: number;
  prevUnnecessaryPercent: number;
  /** Difference in percentage points (positive = more "not necessary" than before). */
  unnecessaryDiffPoints: number;
}

export type Grade = 'green' | 'yellow' | 'red';

export interface MonthAnalysis {
  month: PeriodKey;
  /** True while the month is still running ("Zwischenstand"). */
  interim: boolean;
  totalCents: Cents;
  expenseCount: number;
  monthlyBudgets: MonthlyBudgetResult[];
  yearlyBudgets: YearlyBudgetResult[];
  necessity: NecessityShare[];
  unnecessaryPercent: number;
  topUnnecessary: TopItem[];
  comparison: MonthComparison | null;
  summary: string[];
  grade: Grade | null;
}

function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

/**
 * Analyses one month: budgets kept or overdrawn, necessity shares, largest
 * "not necessary" items, comparison with the previous month, a short rule-based
 * summary and a traffic-light grade.
 *
 * `expenses` must contain all expenses of the month (all budgets).
 * `budgets` must contain every budget that was active in the month or has
 * expenses in it. `prevMonth` is null if there is no previous month data.
 */
export function analyzeMonth(
  expenses: readonly AnalysisExpense[],
  budgets: readonly AnalysisBudget[],
  prevMonth: PrevMonthInput | null,
  options: { month: PeriodKey; today: string },
): MonthAnalysis {
  const { month, today } = options;
  const monthExpenses = expenses.filter((e) => periodKeyOf('monthly', e.date) === month);
  const interim = periodKeyOf('monthly', today) === month;
  const budgetById = new Map(budgets.map((b) => [b.id, b]));

  const spentByBudget = new Map<number, Cents>();
  for (const e of monthExpenses) {
    spentByBudget.set(e.budgetId, (spentByBudget.get(e.budgetId) ?? 0) + e.amountCents);
  }

  const monthlyBudgets: MonthlyBudgetResult[] = [];
  const yearlyBudgets: YearlyBudgetResult[] = [];
  for (const b of budgets) {
    const spentCents = spentByBudget.get(b.id) ?? 0;
    if (b.period === 'monthly') {
      if (b.plannedCents === null && spentCents === 0) continue;
      const plannedCents = b.plannedCents ?? 0;
      const diffCents = plannedCents - spentCents;
      monthlyBudgets.push({
        budgetId: b.id,
        name: b.name,
        archived: b.archived,
        plannedCents,
        spentCents,
        diffCents,
        kept: diffCents >= 0,
      });
    } else if (spentCents > 0 || !b.archived) {
      yearlyBudgets.push({ budgetId: b.id, name: b.name, archived: b.archived, spentCents });
    }
  }

  const totalCents = monthExpenses.reduce((s, e) => s + e.amountCents, 0);
  const expenseCount = monthExpenses.length;
  const necessity: NecessityShare[] = [1, 2, 3].map((level) => {
    const items = monthExpenses.filter((e) => e.necessity === level);
    const amountCents = items.reduce((s, e) => s + e.amountCents, 0);
    return {
      level: level as Necessity,
      amountCents,
      count: items.length,
      shareByAmount: totalCents > 0 ? amountCents / totalCents : 0,
      shareByCount: expenseCount > 0 ? items.length / expenseCount : 0,
    };
  });
  const unnecessaryCents = necessity[0]!.amountCents;
  const unnecessaryPercent = percent(unnecessaryCents, totalCents);

  const topUnnecessary: TopItem[] = monthExpenses
    .filter((e) => e.necessity === 1)
    .sort((a, b) => b.amountCents - a.amountCents || b.date.localeCompare(a.date) || b.id - a.id)
    .slice(0, TOP_UNNECESSARY_COUNT)
    .map((e) => ({
      id: e.id,
      date: e.date,
      budgetId: e.budgetId,
      budgetName: budgetById.get(e.budgetId)?.name ?? '?',
      amountCents: e.amountCents,
      note: e.note,
    }));

  let comparison: MonthComparison | null = null;
  if (prevMonth && prevMonth.expenses.length > 0) {
    const prevTotalCents = prevMonth.expenses.reduce((s, e) => s + e.amountCents, 0);
    const prevUnnecessary = prevMonth.expenses
      .filter((e) => e.necessity === 1)
      .reduce((s, e) => s + e.amountCents, 0);
    const prevUnnecessaryPercent = percent(prevUnnecessary, prevTotalCents);
    comparison = {
      prevMonth: prevMonth.month,
      totalCents,
      prevTotalCents,
      totalDiffCents: totalCents - prevTotalCents,
      unnecessaryPercent,
      prevUnnecessaryPercent,
      unnecessaryDiffPoints: unnecessaryPercent - prevUnnecessaryPercent,
    };
  }

  const overCount = monthlyBudgets.filter((b) => !b.kept).length;
  const grade: Grade | null =
    expenseCount === 0 && monthlyBudgets.length === 0
      ? null
      : overCount >= GRADE_RED_MIN_BUDGETS_OVER ||
          unnecessaryPercent > GRADE_RED_MIN_UNNECESSARY_SHARE * 100
        ? 'red'
        : overCount === 0 && unnecessaryPercent <= GRADE_GREEN_MAX_UNNECESSARY_SHARE * 100
          ? 'green'
          : 'yellow';

  const summary = buildSummary({
    interim,
    monthlyBudgets,
    totalCents,
    expenseCount,
    unnecessaryPercent,
    comparison,
  });

  return {
    month,
    interim,
    totalCents,
    expenseCount,
    monthlyBudgets,
    yearlyBudgets,
    necessity,
    unnecessaryPercent,
    topUnnecessary,
    comparison,
    summary,
    grade,
  };
}

/** Rule-based summary from fixed text blocks, 2–3 sentences (decided in O17: no AI). */
function buildSummary(input: {
  interim: boolean;
  monthlyBudgets: readonly MonthlyBudgetResult[];
  totalCents: Cents;
  expenseCount: number;
  unnecessaryPercent: number;
  comparison: MonthComparison | null;
}): string[] {
  const { interim, monthlyBudgets, totalCents, expenseCount, unnecessaryPercent, comparison } =
    input;
  const sentences: string[] = [];
  const prevName = comparison ? monthName(comparison.prevMonth) : '';

  // 1. Budgets
  if (monthlyBudgets.length > 0) {
    const over = monthlyBudgets.filter((b) => !b.kept);
    if (over.length === 0) {
      sentences.push(interim ? 'Bisher sind alle Budgets im Rahmen.' : 'Alle Budgets eingehalten.');
    } else if (over.length === 1) {
      const b = over[0]!;
      sentences.push(
        `${interim ? 'Bisher ist ein Budget überzogen' : 'Ein Budget überzogen'}: ${b.name} (${formatEuro(b.diffCents)}).`,
      );
    } else {
      sentences.push(
        `${over.length} Budgets ${interim ? 'sind bisher ' : ''}überzogen: ${joinNames(over.map((b) => b.name))}.`,
      );
    }
  }

  // 2. Necessity
  if (expenseCount === 0) {
    sentences.push(
      interim
        ? 'Bisher gibt es keine Ausgaben in diesem Monat.'
        : 'In diesem Monat gab es keine Ausgaben.',
    );
    return sentences;
  }
  let necessitySentence =
    unnecessaryPercent === 0
      ? 'Keine deiner Ausgaben war „überhaupt nicht notwendig“'
      : `${unnecessaryPercent} % deiner Ausgaben ${interim ? 'sind bisher' : 'waren'} nicht notwendig`;
  if (comparison) {
    const d = comparison.unnecessaryDiffPoints;
    if (d === 0) necessitySentence += `, genauso viel wie im ${prevName}`;
    else
      necessitySentence += `, ${Math.abs(d)} ${Math.abs(d) === 1 ? 'Punkt' : 'Punkte'} ${d < 0 ? 'weniger' : 'mehr'} als im ${prevName}`;
  }
  sentences.push(`${necessitySentence}.`);

  // 3. Total compared with previous month
  if (comparison) {
    const d = comparison.totalDiffCents;
    const total = `Insgesamt ${interim ? 'bisher ' : ''}${formatEuro(totalCents)} ausgegeben`;
    sentences.push(
      d === 0
        ? `${total}, genau so viel wie im ${prevName}.`
        : `${total}, ${formatEuro(Math.abs(d))} ${d < 0 ? 'weniger' : 'mehr'} als im ${prevName}.`,
    );
  } else {
    sentences.push(`Insgesamt ${interim ? 'bisher ' : ''}${formatEuro(totalCents)} ausgegeben.`);
  }
  return sentences;
}
