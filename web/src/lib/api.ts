import type {
  AnalysisDto,
  AveragesDto,
  BudgetCreate,
  BudgetDto,
  BudgetHistoryDto,
  BudgetPeriodDto,
  BudgetUpdate,
  DevNoteDto,
  DevNoteUpdate,
  ExpenseCreate,
  ExpenseDto,
  ExpenseUpdate,
  OverviewDto,
} from '@finanz/shared';
import { connection } from './state.svelte';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    connection.offline = true;
    throw new ApiError(0, 'Pi nicht erreichbar. Bitte Verbindung prüfen.');
  }
  connection.offline = false;
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      (data as { error?: string } | null)?.error ?? `Fehler ${res.status}`,
    );
  }
  return data as T;
}

export const api = {
  overview: () => request<OverviewDto>('GET', '/overview'),

  budgets: (includeArchived = false) =>
    request<BudgetDto[]>('GET', `/budgets${includeArchived ? '?includeArchived=1' : ''}`),
  createBudget: (b: BudgetCreate) => request<BudgetDto>('POST', '/budgets', b),
  updateBudget: (id: number, b: BudgetUpdate) => request<BudgetDto>('PATCH', `/budgets/${id}`, b),
  archiveBudget: (id: number) => request<BudgetDto>('DELETE', `/budgets/${id}`),
  budgetPeriod: (id: number, period?: string) =>
    request<BudgetPeriodDto>(
      'GET',
      `/budgets/${id}/expenses${period ? `?period=${encodeURIComponent(period)}` : ''}`,
    ),

  expense: (id: number) => request<ExpenseDto>('GET', `/expenses/${id}`),
  createExpense: (e: ExpenseCreate) => request<ExpenseDto>('POST', '/expenses', e),
  updateExpense: (id: number, e: ExpenseUpdate) =>
    request<ExpenseDto>('PATCH', `/expenses/${id}`, e),
  deleteExpense: (id: number) => request<void>('DELETE', `/expenses/${id}`),

  history: () => request<BudgetHistoryDto[]>('GET', '/history'),
  averages: (months: number) => request<AveragesDto>('GET', `/averages?months=${months}`),
  analysis: (month: string) => request<AnalysisDto>('GET', `/analysis/${month}`),

  devNotes: () => request<DevNoteDto[]>('GET', '/dev-notes?status=all'),
  createDevNote: (text: string) => request<DevNoteDto>('POST', '/dev-notes', { text }),
  updateDevNote: (id: number, n: DevNoteUpdate) =>
    request<DevNoteDto>('PATCH', `/dev-notes/${id}`, n),
  deleteDevNote: (id: number) => request<void>('DELETE', `/dev-notes/${id}`),
};
