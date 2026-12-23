// The browser of the end-to-end tests (tests/e2e: npm ci), so the docs need no other copy.
import { createRequire } from 'node:module';
export const { chromium } = createRequire(new URL('../../tests/e2e/package.json', import.meta.url))('@playwright/test');
