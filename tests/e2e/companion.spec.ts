// The companion (the game without a map): phones and touch tablets open it, any device can switch.
import { devices, type Browser } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { openGame, openPanel } from './fixtures/helpers';
import { authFile, FRONT, LOCALE } from './fixtures/env';

/** The player on a phone (touch, no mouse). */
async function phone(browser: Browser, pageErrors: string[]) {
  const context = await browser.newContext({ ...devices['iPhone 13'], storageState: authFile('player'), locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`phone: ${e.message}`));
  return { context, page };
}

test('a phone opens the companion: the chosen character, dice to the chat, a boss in the fight, back to the map', async ({ browser, gm, data, gmApi, pageErrors }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await data.character(c, 'Bram', { owner: 'player' });
  await data.updateCharacter(cast.goblin.id, { isBoss: true });
  const { context, page } = await phone(browser, pageErrors);

  await page.goto(`/#/game/${c.id}`);
  await expect(page).toHaveURL(/\/mobile$/);
  await expect(page.locator('.cmp-tabs')).toBeVisible({ timeout: 20_000 });

  // Two characters: a choice, remembered.
  await page.locator('.cmp-pill', { hasText: 'Bram' }).click();
  await expect(page.locator('.cmp-pill', { hasText: 'Bram' })).toHaveAttribute('aria-checked', 'true');

  // Dice from the floating button, sent as the character shown.
  await openGame(gm, c.id);
  await openPanel(gm, 'Chat');
  await page.locator('.cmp-dice-fab').click();
  await expect(page.locator('.cmp-dice-head')).toContainText('Bram');
  await page.locator('.cmp-dice .dt-die--d20').click();
  await expect(gm.locator('.chat-msgs')).toContainText('Bram', { timeout: 15_000 });

  // A boss joins a fight: its bar in the combat tab.
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: cast.goblin1, initiative: 5 });
  await page.locator('.cmp-tab', { hasText: 'Combat' }).click();
  await expect(page.locator('.sg-boss')).toHaveCount(1, { timeout: 15_000 });

  // "See the map": the game page, remembered on this device.
  await page.getByRole('button', { name: 'Voir la carte' }).click();
  await expect(page.locator('.sg-topbar')).toBeVisible({ timeout: 20_000 });
  await page.goto(`/#/game/${c.id}`);
  await expect(page.locator('.sg-topbar')).toBeVisible({ timeout: 20_000 });
  await context.close();
});

test('a computer keeps the map and can switch to the companion', async ({ player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(player, c.id);
  await player.getByRole('button', { name: 'Vue compagnon (sans carte)' }).click();
  await expect(player).toHaveURL(/\/mobile$/);
  await expect(player.locator('.cmp-tabs')).toBeVisible({ timeout: 20_000 });
});
