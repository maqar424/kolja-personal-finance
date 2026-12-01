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
    // Default: local only. Inside the Docker container HOST=0.0.0.0 is needed, but
    // docker-compose.yml publishes the port on the host's 127.0.0.1 only, so access
    // from outside still only goes through `tailscale serve`.
    host: env.HOST ?? '127.0.0.1',
    dataDir: resolve(env.DATA_DIR ?? '/var/lib/finanz-pwa'),
    staticDir: resolve(
      env.STATIC_DIR ?? fileURLToPath(new URL('../../web/dist/', import.meta.url)),
    ),
  };
}
