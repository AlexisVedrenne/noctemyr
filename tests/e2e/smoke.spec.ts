// Smoke test: the app signs in through the real form.
// (GM and player in the same game, both connected: game.spec.ts.)
import { test, expect } from './fixtures/test';
import { FRONT, LOCALE, PASSWORD, VIEWPORT } from './fixtures/env';

test('the login form signs in and opens the home page', async ({ browser, accounts }) => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  await page.goto('/#/');
  await page.locator('input[name=username]').fill(accounts.player.pseudo);
  await page.locator('input[name=password]').fill(PASSWORD);
  await page.locator('.login-submit').click();
  await expect(page).toHaveURL(/#\/app\/home$/);
  await context.close();
});
