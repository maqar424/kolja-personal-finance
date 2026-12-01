import { defineConfig, devices } from '@playwright/test';

const PORT = 3101;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
  webServer: {
    // Fresh database with the default seed for every run (ignored by git).
    command: `rm -rf data/e2e && npm run build && DATA_DIR=data/e2e PORT=${PORT} node server/dist/index.js`,
    url: `http://127.0.0.1:${PORT}/api/overview`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
