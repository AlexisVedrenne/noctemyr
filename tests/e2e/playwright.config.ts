import { defineConfig, devices } from '@playwright/test';
import { FRONT, LOCALE, VIEWPORT } from './fixtures/env';

const CI = !!process.env.CI;

export default defineConfig({
  testDir: '.',
  // One worker: GM and player pages share the backend, and the specs check
  // what each one sees in real time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: FRONT,
    viewport: VIEWPORT,
    locale: LOCALE,
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      testMatch: /.*\.spec\.ts/,
      // Needs an API in demo mode: playwright.demo.config.ts.
      testIgnore: /demo[\\/]/,
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, locale: LOCALE },
      dependencies: ['setup'],
    },
  ],
  // E2E_SPA_DIR = a built front (quasar build): served here. Without it, the
  // front must already run on E2E_FRONT (quasar dev).
  ...(process.env.E2E_SPA_DIR
    ? { webServer: { command: 'node serve.mjs', url: FRONT, reuseExistingServer: !CI, timeout: 30_000 } }
    : {}),
});
