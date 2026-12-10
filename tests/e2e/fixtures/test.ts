// The `test` every spec imports: a GM page and a player page (two browser
// contexts, already signed in), test data helpers, and a check that no page
// threw a JavaScript error during the test.
import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { Api } from './api';
import { Data, type Account } from './data';
import { LOCALE, VIEWPORT, accountsFile, authFile, FRONT, type Role } from './env';

interface Fixtures {
  accounts: Record<Role, Account>;
  data: Data;
  /** REST client signed in as the GM. */
  gmApi: Api;
  pageErrors: string[];
  gm: Page;
  player: Page;
}

const signedInPage = (role: Role) =>
  async ({ browser, pageErrors }: { browser: import('@playwright/test').Browser; pageErrors: string[] },
    use: (p: Page) => Promise<void>,
    testInfo: import('@playwright/test').TestInfo) => {
    const context = await browser.newContext({
      storageState: authFile(role),
      viewport: VIEWPORT,
      locale: LOCALE,
      baseURL: FRONT,
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(`${role}: ${e.message}`));
    await use(page);
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach(`${role}-on-failure`, { body: await page.screenshot(), contentType: 'image/png' }).catch(() => {});
    }
    await context.close();
  };

export const test = base.extend<Fixtures>({
  accounts: async ({}, use) => {
    await use(JSON.parse(readFileSync(accountsFile, 'utf-8')).accounts);
  },
  data: async ({ accounts }, use) => {
    await use(new Data(accounts.gm, accounts.player));
  },
  gmApi: async ({ accounts }, use) => {
    await use(new Api(accounts.gm.token));
  },
  pageErrors: async ({}, use) => {
    const errors: string[] = [];
    await use(errors);
    expect(errors, 'JavaScript errors thrown by the pages').toEqual([]);
  },
  gm: signedInPage('gm'),
  player: signedInPage('player'),
});

export { expect };
