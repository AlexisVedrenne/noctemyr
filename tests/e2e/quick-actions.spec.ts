// Shortcut bar: pinning what the sheet does, running it with the sheet closed, keys, free rolls, two screens.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { apiPath, closeNotes, failOn, mapPoint, openGame, openPanel, pinia } from './fixtures/helpers';

const bar = (page: Page) => page.locator('.qb');
const item = (page: Page, name: string) => bar(page).locator('.qb-item', { hasText: name });
const manager = (page: Page) => page.getByRole('dialog', { name: 'Raccourcis' });
const lastMessage = (page: Page) => pinia<string>(page, 's.chat.messages.at(-1)?.content ?? ""');
const messageCount = (page: Page) => pinia<number>(page, 's.chat.messages.length');

/** Selects the token at a map point. */
async function select(page: Page, x: number, y: number, tokenId: string) {
  await expect(async () => {
    const p = await mapPoint(page, x, y);
    await page.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(page, 's.token.selected.tokenId')).toBe(tokenId);
  }).toPass({ timeout: 15_000 });
}

test('player: chooses shortcuts, rolls by click and by key, finds them again', async ({ player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(player, c.id, { tokens: 3 });

  // Their own character's bar, without selecting anything.
  await bar(player).getByRole('button', { name: 'Modifier les raccourcis' }).click();
  await manager(player).getByRole('button', { name: 'Force' }).click();
  await expect(manager(player).getByText('Dans la barre · 1/12')).toBeVisible();
  await manager(player).getByLabel('Nom', { exact: true }).fill('Chance');
  await manager(player).getByLabel('Dés', { exact: true }).fill('1d1');
  await manager(player).getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(manager(player).getByRole('alert')).toContainText('Formule de dés invalide.');
  await manager(player).getByLabel('Dés', { exact: true }).fill('2d6+1');
  await manager(player).getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(manager(player).getByText('Dans la barre · 2/12')).toBeVisible();
  await manager(player).getByRole('button', { name: 'Avancer « Chance »' }).click();
  await expect(manager(player).locator('.qd-name')).toHaveText(['Chance', 'Force']);

  // The keys are not for the game while the window is open.
  const before = await messageCount(player);
  await player.keyboard.press('Escape');
  await expect(manager(player)).toBeHidden();
  await item(player, 'Chance').click();
  await expect.poll(() => messageCount(player)).toBe(before + 1);
  await expect.poll(() => lastMessage(player)).toContain('Chance');
  await player.keyboard.press('Digit2');
  await expect.poll(() => messageCount(player)).toBe(before + 2);
  await expect.poll(() => lastMessage(player)).toContain('Force');

  await player.reload();
  await expect(bar(player).locator('.qb-name')).toHaveText(['Chance', 'Force'], { timeout: 20_000 });
});

test('typing a digit in the chat rolls nothing', async ({ player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(player, 'Chat');
  await bar(player).getByRole('button', { name: 'Modifier les raccourcis' }).click();
  await manager(player).getByRole('button', { name: 'Force' }).click();
  await expect(manager(player).getByText('Dans la barre · 1/12')).toBeVisible();
  await player.keyboard.press('Escape');
  await expect(manager(player)).toBeHidden();
  const before = await messageCount(player);
  const field = player.locator('.sg-sidebar textarea, .sg-sidebar input[type="text"]').last();
  await field.click();
  await player.keyboard.press('Digit1');
  await expect(field).not.toHaveValue('');
  // A real roll afterwards: the only message added.
  await item(player, 'Force').click();
  await expect.poll(() => messageCount(player)).toBe(before + 1);
});

test('GM: bar of the selected token, attack on the target with the sheet closed, Alt + digit', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { force: 3, weapon: 'hache_lourde' });
  await gmApi.must('PUT', `/character/${cast.aria.id}/quick-actions?campaignId=${c.id}`, [{ actionKey: 'attack.melee', label: 'Mêlée' }]);
  const { id } = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const [tokenId, initiative] of [[cast.ariaToken, 20], [cast.goblin1, 10]] as const) {
    await gmApi.must('POST', `/campaign/${c.id}/combat/${id}/join`, { tokenId, initiative });
  }
  await openGame(gm, c.id, { tokens: 3 });
  await expect(bar(gm)).toHaveCount(0);
  await openPanel(gm, 'Combat');
  await select(gm, 125, 125, cast.ariaToken);
  await expect(item(gm, 'Mêlée')).toBeEnabled();
  const row = gm.locator('.cr', { hasText: 'Gobelin 1' });
  await row.locator('.cr-act--target').click({ force: true });

  // Every die at 0.7 of its faces: 15 + 3 = 18 against 10, 6 + 3 damage.
  await gm.evaluate(() => { Math.random = () => 0.7; });
  await gm.keyboard.press('Alt+Digit1');
  await expect(row.locator('.cr-hp-val')).toHaveText('11/20');
  await expect.poll(() => lastMessage(gm)).toMatch(/\*\*18\*\*.*Touché.*\*\*9\*\*/);
});

test('right click on the sheet pins and takes off; the other screen follows; a refusal is shown', async ({ gm, data }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await select(gm, 125, 125, cast.ariaToken);
  const second = await gm.context().newPage();
  await openGame(second, c.id, { tokens: 3 });
  await select(second, 125, 125, cast.ariaToken);
  await expect(bar(second)).toBeVisible();

  await expect(async () => {
    const p = await mapPoint(gm, 125, 125);
    await gm.mouse.dblclick(p.x, p.y);
    await expect(gm.locator('.sheet-root').last()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  const melee = gm.locator('.sheet-root').last().locator('[data-shortcut="attack.melee"]');
  await melee.click({ button: 'right' });
  await gm.getByText('Ajouter aux raccourcis').click();
  await expect(item(gm, 'Mêlée')).toBeVisible();
  await expect(item(second, 'Mêlée')).toBeVisible();

  await gm.route(apiPath('/quick-actions'), failOn('PUT'), { times: 1 });
  await melee.click({ button: 'right' });
  await gm.getByText('Retirer des raccourcis').click();
  await expect(gm.locator('.q-notification')).toContainText('Erreur serveur simulée');
  await expect(item(gm, 'Mêlée')).toBeVisible();
  await closeNotes(gm);
  await melee.click({ button: 'right' });
  await gm.getByText('Retirer des raccourcis').click();
  await expect(item(gm, 'Mêlée')).toHaveCount(0);
  await expect(item(second, 'Mêlée')).toHaveCount(0);
  await second.close();
});

test('generic sheet: its lines can be pinned; a line that is gone stays greyed', async ({ player, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'generic' });
  const { aria } = await data.cast(c);
  await gmApi.must('PUT', `/character/${aria.id}/sheet`, { abilities: [{ id: 'a1', name: 'Boule de feu', description: '', roll: '8d6' }] });
  await openGame(player, c.id, { tokens: 3 });
  await bar(player).getByRole('button', { name: 'Modifier les raccourcis' }).click();
  await manager(player).getByRole('button', { name: 'Boule de feu' }).click();
  await expect(manager(player).getByText('Dans la barre · 1/12')).toBeVisible();
  await player.keyboard.press('Escape');
  await item(player, 'Boule de feu').click();
  await expect.poll(() => lastMessage(player)).toContain('Boule de feu');
  await gmApi.must('PUT', `/character/${aria.id}/sheet`, { abilities: [] });
  await expect(item(player, 'Boule de feu')).toBeDisabled();
});
