import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('listens on localhost only by default', () => {
    const c = loadConfig({});
    expect(c.host).toBe('127.0.0.1');
    expect(c.port).toBe(3000);
    expect(c.dataDir).toBe('/var/lib/finanz-pwa');
  });

  it('can be configured for the container', () => {
    const c = loadConfig({ HOST: '0.0.0.0', PORT: '3001', DATA_DIR: '/data' });
    expect(c).toMatchObject({ host: '0.0.0.0', port: 3001, dataDir: '/data' });
  });
});
