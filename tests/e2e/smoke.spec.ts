// Smoke test: the app signs in through the real form, and a GM and a player
// open the same game and see each other connected (SignalR presence).
import { test, expect } from './fixtures/test';
import { openGame } from './fixtures/helpers';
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

test.fixme('GM and player open the game and see each other connected', async ({ gm, player, data }) => {
  const campaign = await data.campaign();
  const aria = await data.character(campaign, 'Aria', { owner: 'player' });
  await data.token(aria.id, campaign.stageId, 100, 100);

  await openGame(gm, campaign.id);
  await openGame(player, campaign.id);

  // The GM gets the GM tools, the player does not.
  await expect(gm.getByRole('button', { name: 'Acteurs' })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Acteurs' })).toHaveCount(0);

  // Presence over SignalR: both members shown connected, on both pages.
  for (const page of [gm, player]) {
    await expect(page.locator('.connected-player__dot[aria-label="Connecté"]')).toHaveCount(2);
  }
});
