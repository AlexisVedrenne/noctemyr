// The `test` every spec imports: a GM page and a player page (two browser
// contexts, already signed in), test data helpers, and a check that no page
// threw a JavaScript error during the test.
import { test as base, expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { Api } from './api';
import { Data, type Account } from './data';
import { LOCALE, VIEWPORT, accountsFile, authFile, FRONT, type Role } from './env';

interface TestFixtures {
  pageErrors: string[];
  gm: Page;
  player: Page;
  /** The SuperAdmin, for specs that need a third member (e.g. an invited GM). */
  admin: Page;
}

interface WorkerFixtures {
  accounts: Record<Role, Account>;
  /** Test data through the API (worker-scoped: usable in beforeAll). */
  data: Data;
  /** REST client signed in as the GM. */
  gmApi: Api;
}

const signedInPage = (role: Role) =>
  async ({ browser, pageErrors }: { browser: Browser; pageErrors: string[] }, use: (p: Page) => Promise<void>, testInfo: TestInfo) => {
    const context = await browser.newContext({ storageState: authFile(role), viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
    // The home page's entry screen (once per session) would cover the navigation rail.
    await context.addInitScript(() => { try { sessionStorage.setItem('noctaris_threshold_seen', '1'); } catch { /* private mode */ } });
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(`${role}: ${e.message}`));
    await use(page);
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach(`${role}-on-failure`, { body: await page.screenshot(), contentType: 'image/png' }).catch(() => {});
    }
    await context.close();
  };

export const test = base.extend<TestFixtures, WorkerFixtures>({
  accounts: [async ({}, use) => {
    await use(JSON.parse(readFileSync(accountsFile, 'utf-8')).accounts);
  }, { scope: 'worker' }],
  data: [async ({ accounts }, use) => {
    await use(new Data(accounts.gm, accounts.player));
  }, { scope: 'worker' }],
  gmApi: [async ({ accounts }, use) => {
    await use(new Api(accounts.gm.token));
  }, { scope: 'worker' }],
  pageErrors: async ({}, use) => {
    const errors: string[] = [];
    await use(errors);
    expect(errors, 'JavaScript errors thrown by the pages').toEqual([]);
  },
  gm: signedInPage('gm'),
  player: signedInPage('player'),
  admin: signedInPage('admin'),
});

export { expect };
