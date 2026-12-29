import { NECESSITY_LABELS } from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { AppContext } from '../context';

/** Quotes a CSV field if needed (semicolon-separated, for German spreadsheet apps). */
export function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 11260 -> "112,60" (no thousands separator, comma as decimal separator). */
export function csvAmount(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

export const exportRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  const filename = (ext: string) => `finanz-export-${ctx.today()}.${ext}`;

  app.get('/export.csv', async (_req, reply) => {
    const categories = new Map(
      ctx.repo.listCategories(ctx.today(), { includeArchived: true }).map((c) => [c.dto.id, c.dto]),
    );
    const header = [
      'Datum',
      'Kategorie',
      'Unterkategorie',
      'Periode',
      'Betrag (EUR)',
      'Notwendigkeit',
      'Notiz',
    ];
    const rows = ctx.repo
      .listExpenses()
      .reverse()
      .map((e) => {
        const c = categories.get(e.categoryId);
        const sub = c?.subcategories.find((s) => s.id === e.subcategoryId);
        return [
          e.date,
          c?.name ?? '',
          sub?.name ?? '',
          c?.period === 'yearly' ? 'jährlich' : 'monatlich',
          csvAmount(e.amountCents),
          NECESSITY_LABELS[e.necessity],
          e.note ?? '',
        ];
      });
    const csv = [header, ...rows].map((r) => r.map(csvField).join(';')).join('\r\n');
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="${filename('csv')}"`)
      .send(`\uFEFF${csv}\r\n`); // BOM so spreadsheet apps detect UTF-8
  });

  app.get('/export.json', async (_req, reply) => {
    const today = ctx.today();
    const data = {
      exportedAt: ctx.now().toISOString(),
      categories: ctx.repo
        .listCategories(today, { includeArchived: true })
        .map((c) => ({ ...c.dto, budgetHistory: c.history })),
      expenses: ctx.repo.listExpenses().reverse(),
    };
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="${filename('json')}"`)
      .send(JSON.stringify(data, null, 2));
  });
};
