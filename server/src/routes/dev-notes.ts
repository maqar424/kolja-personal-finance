import {
  berlinDate,
  devNoteCreateSchema,
  devNoteUpdateSchema,
  type DevNoteDto,
} from '@finanz/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { notFound, parse } from '../http-error';
import { idParams } from './common';

const listQuery = z.object({ status: z.enum(['open', 'done', 'all']).optional() });

/** Open notes as a Markdown list: "- [#12, 2026-12-03] Text" (SPEC 6a). */
export function devNotesMarkdown(notes: readonly DevNoteDto[]): string {
  const lines = notes
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((n) => {
      const [first = '', ...rest] = n.text.trim().split(/\r?\n/);
      const date = berlinDate(new Date(n.createdAt));
      return [`- [#${n.id}, ${date}] ${first}`, ...rest.map((l) => `  ${l}`.trimEnd())].join('\n');
    });
  return `${lines.join('\n')}${lines.length ? '\n' : ''}`;
}

export const devNoteRoutes: FastifyPluginAsync<AppContext> = async (app, ctx) => {
  const load = (id: number) => {
    const n = ctx.repo.getDevNote(id);
    if (!n) throw notFound('Notiz');
    return n;
  };

  // OPEN(O13): notes reach Claude Code via this Markdown endpoint and `npm run notes:pull`.
  app.get('/dev-notes.md', async (_req, reply) => {
    return reply
      .header('Content-Type', 'text/markdown; charset=utf-8')
      .send(devNotesMarkdown(ctx.repo.listDevNotes('open')));
  });

  app.get('/dev-notes', async (req): Promise<DevNoteDto[]> => {
    return ctx.repo.listDevNotes(parse(listQuery, req.query).status ?? 'all');
  });

  app.post('/dev-notes', async (req, reply): Promise<DevNoteDto> => {
    const { text } = parse(devNoteCreateSchema, req.body);
    const id = ctx.repo.insertDevNote(text, ctx.now().toISOString());
    reply.status(201);
    return load(id);
  });

  // OPEN(O14): only Kolja marks notes as done in the app; Claude Code just reports them.
  app.patch('/dev-notes/:id', async (req): Promise<DevNoteDto> => {
    const { id } = parse(idParams, req.params);
    const input = parse(devNoteUpdateSchema, req.body);
    const current = load(id);
    const status = input.status ?? current.status;
    ctx.repo.updateDevNote(id, {
      text: input.text ?? current.text,
      status,
      doneAt: status === 'done' ? (current.doneAt ?? ctx.now().toISOString()) : null,
    });
    return load(id);
  });

  app.delete('/dev-notes/:id', async (req, reply) => {
    const { id } = parse(idParams, req.params);
    if (!ctx.repo.deleteDevNote(id)) throw notFound('Notiz');
    return reply.status(204).send();
  });
};
