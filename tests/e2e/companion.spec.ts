// The companion (the game without a map): phones and touch tablets open it, any device can switch.
import { devices, type Browser } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { openGame, openPanel } from './fixtures/helpers';
import { authFile, FRONT, LOCALE } from './fixtures/env';

/** A member on a phone (touch, no mouse). */
async function phone(browser: Browser, pageErrors: string[], role: 'player' | 'gm' = 'player') {
  const context = await browser.newContext({ ...devices['iPhone 13'], storageState: authFile(role), locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`${role} phone: ${e.message}`));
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

test('the GM on a phone: the level by type with HP, a sheet that fits, players sent to a level, secret dice, the campaign paused', async ({ browser, data, gmApi, pageErrors }) => {
  // Vestigia: its sheet used to be wider than a phone.
  const c = await data.campaign({ gameSystemKey: 'vestigia' });
  const cast = await data.cast(c);
  await data.character(c, 'Bram', { owner: 'player' });
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { pvCurrent: 6 });
  const tower = await gmApi.must<{ id: string }>('POST', '/map', { name: 'Tour du mage', description: 'e2e', gridSize: 50, showGrid: true, campaign: { id: c.id } });
  const { context, page } = await phone(browser, pageErrors, 'gm');

  await page.goto(`/#/game/${c.id}`);
  await expect(page.locator('.cmp-tabs')).toBeVisible({ timeout: 20_000 });
  // Party: the tokens of the level by type, the player's type first, one line per token.
  await expect(page.locator('.cmp-group').first().locator('.cmp-member', { hasText: 'Aria' })).toContainText('6 / 30');
  await expect(page.locator('.cmp-member-name')).toContainText(['Aria', 'Gobelin 1', 'Gobelin 2']);
  // A player's character without a token here: in "not on this level", closed at first.
  const away = page.locator('.cmp-group', { hasText: 'Pas sur ce niveau' });
  await expect(away.locator('.cmp-member')).toHaveCount(0);
  await away.locator('.cmp-group-head').click();
  await expect(away.locator('.cmp-member', { hasText: 'Bram' })).toBeVisible();
  // A tap opens the sheet, never wider than the phone.
  await page.locator('.cmp-member', { hasText: 'Aria' }).click();
  await expect(page.locator('.cmp-back')).toBeVisible();
  await expect(page.locator('.cmp-sheet-body .stat-row').first()).toBeVisible();
  const [scrollW, clientW] = await page.locator('.cmp-sheet-body .q-scrollarea__content').evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(scrollW).toBeLessThanOrEqual(clientW);

  // Levels: send the players to the tower.
  await page.locator('.cmp-tab', { hasText: 'Niveaux' }).click();
  await page.locator('.cmp-map', { hasText: 'Tour du mage' }).getByRole('button', { name: 'Y envoyer les joueurs' }).click();
  await expect(page.locator('.cmp-map', { hasText: 'Tour du mage' }).locator('.cmp-here')).toBeVisible();
  await expect.poll(async () => {
    const maps = await gmApi.must<{ id: string; stages: { isActive: boolean }[] }[]>('GET', `/map/${c.id}/all`);
    return maps.find((m) => m.id === tower.id)?.stages[0]?.isActive;
  }).toBe(true);

  // Dice: secret at first for the GM.
  await page.locator('.cmp-dice-fab').click();
  await expect(page.locator('.cmp-dice .dt-secret input')).toBeChecked();
  await page.keyboard.press('Escape');

  // Status from the header: paused.
  await page.locator('.cmp-status').click();
  await page.locator('.sg-pop .q-item', { hasText: 'En pause' }).click();
  await expect.poll(async () => (await gmApi.must<{ status: string }>('GET', `/campaign/${c.id}`)).status).toBe('Paused');
  await context.close();
});
