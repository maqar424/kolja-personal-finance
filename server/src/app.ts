import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';
import { createContext } from './context';
import type { Db } from './db';
import { HttpError } from './http-error';
import { Repo } from './repo';
import { analysisRoutes } from './routes/analysis';
import { categoryRoutes } from './routes/categories';
import { devNoteRoutes } from './routes/dev-notes';
import { expenseRoutes } from './routes/expenses';
import { exportRoutes } from './routes/export';
import { historyRoutes } from './routes/history';
import { overviewRoutes } from './routes/overview';

export interface AppOptions {
  db: Db;
  now?: () => Date;
  /** Directory with the built web app; omitted in tests. */
  staticDir?: string;
  logger?: boolean;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  const ctx = createContext(new Repo(opts.db), opts.now);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.statusCode).send({ error: err.message, details: err.details });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    return reply
      .status(status)
      .send({ error: status >= 500 ? 'Interner Fehler.' : (err as Error).message });
  });

  await app.register(
    async (api) => {
      await api.register(overviewRoutes, ctx);
      await api.register(categoryRoutes, ctx);
      await api.register(expenseRoutes, ctx);
      await api.register(historyRoutes, ctx);
      await api.register(analysisRoutes, ctx);
      await api.register(exportRoutes, ctx);
      await api.register(devNoteRoutes, ctx);
    },
    { prefix: '/api' },
  );

  const serveWeb = !!opts.staticDir && existsSync(join(opts.staticDir, 'index.html'));
  if (serveWeb) {
    await app.register(fastifyStatic, {
      root: opts.staticDir,
      setHeaders(reply, path) {
        // Hashed assets can be cached forever, everything else (index.html, sw.js) must revalidate.
        reply.header(
          'Cache-Control',
          path.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
        );
      },
    });
  }

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/') || !serveWeb) {
      return reply.status(404).send({ error: 'Nicht gefunden.' });
    }
    return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
  });

  return app;
}
