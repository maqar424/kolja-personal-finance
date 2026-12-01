import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  host: string;
  dataDir: string;
  staticDir: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    // Never configurable: access from outside only goes through `tailscale serve`.
    host: '127.0.0.1',
    dataDir: resolve(env.DATA_DIR ?? '/var/lib/finanz-pwa'),
    staticDir: resolve(
      env.STATIC_DIR ?? fileURLToPath(new URL('../../web/dist/', import.meta.url)),
    ),
  };
}
