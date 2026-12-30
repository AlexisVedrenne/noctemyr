// Shortcut strip of the companion (phone): the player's character, the target of the combat tab, the GM's turn.
import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { pinia } from './fixtures/helpers';
import { authFile, FRONT, LOCALE } from './fixtures/env';

async function phone(browser: Browser, pageErrors: string[], role: 'player' | 'gm', campaignId: string) {
  const context = await browser.newContext({ ...devices['iPhone 13'], storageState: authFile(role), locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`${role} phone: ${e.message}`));
  await page.goto(`/#/game/${campaignId}`);
  await expect(page.locator('.cmp-tabs')).toBeVisible({ timeout: 20_000 });
  return { context, page };
}
const strip = (page: Page) => page.locator('.qb--strip');
const item = (page: Page, name: string) => strip(page).locator('.qb-item', { hasText: name });
const last = (page: Page) => pinia<string>(page, "(m => `${m?.content ?? ''} ${m?.diceLabel ?? ''}`)(s.chat.messages.at(-1))");

test('player on a phone: picks shortcuts, rolls from the sheet and the combat tabs, on the target chosen there', async ({ browser, data, gmApi, pageErrors }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await data.character(c, 'Bram', { owner: 'player' });
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { force: 3, weapon: 'hache_lourde', talent: 'berserker', techniques: ['frappe_puissante', 'parade', 'cri_de_guerre'] });
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const [tokenId, initiative] of [[cast.ariaToken, 20], [cast.goblin1, 10]] as const) {
    await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId, initiative });
  }
  const { context, page } = await phone(browser, pageErrors, 'player', c.id);
  await page.locator('.cmp-pill', { hasText: 'Aria' }).click();
  await strip(page).getByRole('button', { name: 'Modifier les raccourcis' }).click();
  const dialog = page.getByRole('dialog', { name: 'Raccourcis' });
  for (const name of ['Force', 'Esprit', 'Attaque féroce', 'Frappe puissante', 'Parade']) {
    await dialog.getByRole('button', { name, exact: true }).click();
    await expect(dialog.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(dialog.getByText('clic droit')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('dialog.png') });
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await expect(dialog).toBeHidden();

  // One line, buttons for a finger, the dice button above it; the page itself never scrolls sideways.
  const [bar, first, dice] = await Promise.all([strip(page), item(page, 'Force'), page.locator('.cmp-dice-fab')].map((l) => l.boundingBox()));
  expect(first!.height).toBeGreaterThanOrEqual(44);
  expect(bar!.height).toBeLessThan(62);
  expect(dice!.y + dice!.height).toBeLessThanOrEqual(bar!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('sheet.png') });
  await item(page, 'Force').click();
  await expect.poll(() => last(page)).toContain('Force');

  // The other character has their own strip.
  await page.locator('.cmp-pill', { hasText: 'Bram' }).click();
  await expect(item(page, 'Force')).toHaveCount(0);
  await page.locator('.cmp-pill', { hasText: 'Aria' }).click();

  await page.locator('.cmp-tab', { hasText: 'Combat' }).click();
  await page.locator('.cr', { hasText: 'Gobelin' }).locator('.cr-act--target').click();
  await page.evaluate(() => { Math.random = () => 0.7; });
  await item(page, 'Attaque féroce').click();
  await expect.poll(() => last(page)).toMatch(/Attaque féroce.*Gobelin/);
  await page.screenshot({ path: test.info().outputPath('combat.png') });
  // Not in the way of the other tabs.
  await page.locator('.cmp-tab', { hasText: 'Chat' }).click();
  await expect(strip(page)).toHaveCount(0);
  await context.close();
});

test('GM on a phone: the strip of the token whose turn it is, then of the opened sheet', async ({ browser, data, gmApi, pageErrors }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  const save = (id: string, actionKey: string, label: string) => gmApi.must('PUT', `/character/${id}/quick-actions?campaignId=${c.id}`, [{ actionKey, label }]);
  await save(cast.goblin.id, 'stat.agilite', 'Agilité');
  await save(cast.aria.id, 'stat.force', 'Force');
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const [tokenId, initiative] of [[cast.goblin1, 20], [cast.ariaToken, 10]] as const) {
    await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId, initiative });
  }
  const active = async () => pinia<string | null>(page, "(q => q ? [...q.participants].sort((a, b) => a.order - b.order)[q.currentTurnIndex ?? 0]?.name ?? null : null)(s.combat.session)");
  const { context, page } = await phone(browser, pageErrors, 'gm', c.id);
  await expect(strip(page)).toHaveCount(0);
  await page.locator('.cmp-tab', { hasText: 'Combat' }).click();
  await expect(strip(page)).toHaveAttribute('aria-label', /Raccourcis de (Gobelin|Aria)/);
  const goblinFirst = /Gobelin/.test((await strip(page).getAttribute('aria-label'))!);
  expect(await active()).toMatch(goblinFirst ? /Gobelin/ : /Aria/);
  await expect(item(page, goblinFirst ? 'Agilité' : 'Force')).toBeVisible();
  await page.getByRole('button', { name: 'Tour suivant' }).click();
  await expect(item(page, goblinFirst ? 'Force' : 'Agilité')).toBeVisible();

  await page.locator('.cmp-tab', { hasText: 'Groupe' }).click();
  await expect(strip(page)).toHaveCount(0);
  await page.locator('.cmp-member', { hasText: 'Gobelin 2' }).click();
  await item(page, 'Agilité').click();
  await expect.poll(() => last(page)).toContain('Agilité');
  await context.close();
});
