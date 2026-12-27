// Demo instance: an API of its own (Demo__Enabled=true) and the same built front, on ports of their own.
import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';
import { FRONT, LOCALE, VIEWPORT } from './fixtures/env';

export default defineConfig({
  ...base,
  testDir: './demo',
  projects: [{ name: 'demo', testMatch: /.*\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, locale: LOCALE } }],
  webServer: { command: 'node serve.mjs', url: FRONT, reuseExistingServer: false, timeout: 30_000 },
});
