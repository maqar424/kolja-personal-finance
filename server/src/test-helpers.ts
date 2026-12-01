import type { FastifyInstance, InjectOptions } from 'fastify';
import { buildApp } from './app';
import { openDb, seedIfEmpty, type Db } from './db';

export interface TestApp {
  app: FastifyInstance;
  db: Db;
  /** Sets the fake clock, e.g. setNow('2026-12-01T10:00:00+01:00'). */
  setNow: (iso: string) => void;
  req: <T = unknown>(
    method: InjectOptions['method'],
    url: string,
    body?: unknown,
  ) => Promise<{ status: number; body: T; raw: string; headers: Record<string, unknown> }>;
}

/** App with an in-memory database, seeded at `startIso`, and a controllable clock. */
export async function createTestApp(
  startIso: string,
  opts: { seed?: boolean } = {},
): Promise<TestApp> {
  let now = new Date(startIso);
  const db = openDb(':memory:');
  if (opts.seed !== false) seedIfEmpty(db, now);
  const app = await buildApp({ db, now: () => now });
  return {
    app,
    db,
    setNow: (iso) => {
      now = new Date(iso);
    },
    req: async (method, url, body) => {
      const res = await app.inject({
        method,
        url,
        ...(body === undefined ? {} : { payload: body as InjectOptions['payload'] }),
      });
      let parsed: unknown;
      try {
        parsed = res.body ? JSON.parse(res.body) : undefined;
      } catch {
        // not JSON (CSV, Markdown); use `raw`
      }
      return { status: res.statusCode, body: parsed as never, raw: res.body, headers: res.headers };
    },
  };
}
