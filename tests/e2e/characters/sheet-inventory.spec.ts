// Sheet dialog, inventory with one bag per goblin token, give mode, locked
// sheets, merging the bags back. GM + player.
import { test, expect } from '../fixtures/test';
import type { Campaign, Cast } from '../fixtures/data';
import type { Page } from '@playwright/test';
import { apiPath, closeNotes, failOn, mapPoint, notes, openGame, openPanel, rowAction, serverError, tokenMenu } from '../fixtures/helpers';

test.describe.configure({ mode: 'serial' });

let c: Campaign;
let cast: Cast;

test.beforeAll(async ({ data }) => {
  c = await data.campaign();
  cast = await data.cast(c);
  await data.updateCharacter(cast.goblin.id, { tokensShareSheet: false, tokensShareInventory: false });
});

/** Items of an inventory, "Namexqty" joined (the bag of a token when given). */
async function inventory(api: import('../fixtures/api').Api, characterId: string, tokenId?: string): Promise<string> {
  const items = await api.must<{ name: string; quantity: number }[] | null>('GET',
    `/character/${characterId}/inventory${tokenId ? `?tokenId=${tokenId}` : ''}`);
  return (items ?? []).map((i) => `${i.name}x${i.quantity}`).join(',');
}

// Token centres: Aria (125, 125), goblin 1 (325, 125), goblin 2 (425, 125).
const openSheet = async (page: Page, x: number, y: number) => {
  await tokenMenu(page, x, y, 'Fiche');
  await expect(page.locator('.sheet-card')).toBeVisible();
};
const inventoryTab = (page: Page) => page.locator('.sheet-card [role=tab]', { hasText: 'Inventaire' });
const addItem = (page: Page) => page.locator('.sheet-card').getByRole('button', { name: 'Ajouter un objet' });

test('sheet dialog: named controls, tabs, save failure, Escape order', async ({ player }) => {
  await openGame(player, c.id, { tokens: 3 });
  await openSheet(player, 125, 125);
  await expect(player.locator('.sheet-card button[aria-label="Fermer"]')).toHaveCount(1);
  await expect(player.locator('.sheet-card [role=tab]'), 'sheet, inventory, notes').toHaveCount(3);
  await player.locator('.sheet-card [role=tab][aria-selected=true]').focus();
  await player.keyboard.press('ArrowRight');
  await expect(inventoryTab(player), 'arrows switch the tabs').toHaveAttribute('aria-selected', 'true');
  expect(await player.evaluate(() => document.activeElement?.textContent ?? '')).toContain('Inventaire');
  await player.keyboard.press('ArrowLeft');

  const minus = player.locator('.sheet-card button[aria-label="PV : un de moins"]').first();
  await expect(minus, '±PV buttons named').toBeVisible();
  await player.route('**/sheet**', (r) => r.fulfill(serverError));
  await minus.click();
  await expect.poll(() => notes(player), { message: 'save failure: message with the reason' })
    .toContain("La fiche n'a pas été enregistrée : Erreur serveur simulée");
  await player.unroute('**/sheet**');
  await closeNotes(player);

  await player.locator('.sheet-card .q-select').first().click();
  const menu = await player.locator('.q-menu').last().boundingBox();
  expect(menu && menu.y > 0 && menu.y + menu.height <= 900, `weapon list on screen ${JSON.stringify(menu)}`).toBe(true);
  await player.keyboard.press('Escape');
  await expect(player.locator('.q-menu'), 'Escape closes the list first').toHaveCount(0);
  await expect(player.locator('.sheet-card')).toHaveCount(1);
  await player.keyboard.press('Escape');
  await expect(player.locator('.sheet-card'), 'then the sheet').toHaveCount(0);
});

test('inventory: add with checks, give to a goblin token, Escape cancels', async ({ player, gmApi }) => {
  await openGame(player, c.id, { tokens: 3 });
  await openSheet(player, 125, 125);
  await inventoryTab(player).click();
  await addItem(player).click();
  const sub = player.getByRole('dialog', { name: 'Ajouter un objet' });
  const submit = sub.locator('button[type=submit]');
  let posts = 0;
  player.on('request', (r) => { if (r.method() === 'POST' && /\/inventory(\?|$)/.test(r.url())) posts++; });
  await sub.locator('input').first().fill('Corde');
  await sub.locator('input[type=number]').fill('0');
  await submit.click();
  await expect(sub, 'quantity 0 stopped before sending').toContainText('Au moins 1.');
  expect(posts).toBe(0);

  await sub.locator('input[type=number]').fill('3');
  const INVENTORY = apiPath('/inventory');
  await player.route(INVENTORY, failOn('POST'));
  await submit.click();
  await expect(sub.locator('.dialog-error')).toContainText('Erreur serveur simulée');
  await expect(sub.locator('input').first(), 'input kept').toHaveValue('Corde');
  await player.unroute(INVENTORY);
  await submit.click();
  await expect.poll(() => inventory(gmApi, cast.aria.id), { message: 'item added' }).toBe('Cordex3');
  await closeNotes(player);
  const names = await player.locator('.sheet-card .iv-row button').evaluateAll((els) => els.map((x) => x.getAttribute('aria-label')));
  expect(names.length).toBeGreaterThanOrEqual(4);
  expect(names.every(Boolean), `item buttons named ${JSON.stringify(names)}`).toBe(true);
  expect(names).toContain('Donner « Corde »');

  // Give 2 of 3 to goblin 1, which has its own bag.
  await player.locator('.sheet-card .iv-row').first().hover();
  await player.locator('.sheet-card button[aria-label="Donner « Corde »"]').click();
  await player.locator('.q-dialog input[type=number]').last().fill('2');
  await player.locator('.q-dialog .q-btn', { hasText: 'Choisir le jeton' }).click();
  const banner = player.locator('.give-banner');
  await expect(banner).toContainText('Cliquez sur le jeton qui reçoit « 2 × Corde »');
  await expect(player.locator('.sheet-card'), 'sheet closed').toHaveCount(0);

  const empty = await mapPoint(player, 700, 600);
  await player.mouse.click(empty.x, empty.y);
  await expect.poll(() => notes(player), { message: 'click beside a token says why' }).toContain('Cliquez sur un jeton');
  await expect(banner, 'mode kept').toHaveCount(1);
  await closeNotes(player);
  const own = await mapPoint(player, 125, 125);
  await player.mouse.click(own.x, own.y);
  await expect.poll(() => notes(player), { message: 'own token refused' }).toContain('déjà dans cet inventaire');
  await expect(banner).toHaveCount(1);
  await closeNotes(player);
  const g1 = await mapPoint(player, 325, 125);
  await player.mouse.click(g1.x, g1.y);
  await expect.poll(async () => [
    await inventory(gmApi, cast.aria.id), await inventory(gmApi, cast.goblin.id, cast.goblin1), await inventory(gmApi, cast.goblin.id, cast.goblin2),
  ], { message: '2 given to goblin 1 only' }).toEqual(['Cordex1', 'Cordex2', '']);
  await closeNotes(player);

  await openSheet(player, 125, 125);
  await inventoryTab(player).click();
  await player.locator('.sheet-card .iv-row').first().hover();
  await player.locator('.sheet-card button[aria-label="Donner « Corde »"]').click();
  await expect(player.locator('.q-dialog').last()).toBeVisible();
  await player.keyboard.press('Escape');
  await expect(banner, 'Escape cancels').toHaveCount(0);
});

test('GM: goblin sheets named after their token, one bag each, named deletion', async ({ gm }) => {
  await openGame(gm, c.id, { tokens: 3 });
  await openSheet(gm, 425, 125);
  await expect(gm.getByRole('dialog', { name: 'Gobelin 2' })).toBeVisible();
  await inventoryTab(gm).click();
  await expect(gm.locator('.sheet-card .iv-empty'), 'goblin 2 bag empty').toHaveCount(1);
  await gm.keyboard.press('Escape');
  await expect(gm.locator('.sheet-card')).toHaveCount(0);

  await openSheet(gm, 325, 125);
  await inventoryTab(gm).click();
  await expect(gm.locator('.sheet-card .iv-row').first()).toContainText('Corde');
  await expect(gm.locator('.sheet-card .iv-qty-n').first(), 'goblin 1 has the 2 ropes').toHaveText('2');
  await gm.locator('.sheet-card .iv-row').first().hover();
  await gm.locator('.sheet-card button[aria-label="Supprimer « Corde »"]').click();
  await expect(gm.locator('.confirm-dialog')).toContainText("Supprimer « Corde » de l'inventaire ?");
  await gm.locator('.confirm-dialog').getByRole('button', { name: 'Annuler' }).click();
});

test('sheet editing off: notice shown, inventory still editable', async ({ player, data }) => {
  await openGame(player, c.id, { tokens: 3 });
  await data.permissions(c.id, false);
  try {
    await openSheet(player, 125, 125);
    await player.locator('.sheet-card [role=tab]', { hasText: 'Fiche' }).click();
    await expect(player.locator('.sheet-card .sh-locked')).toContainText('Le MJ a désactivé la modification des fiches');
    await inventoryTab(player).click();
    await expect(addItem(player)).toHaveCount(1);
  } finally {
    await data.permissions(c.id, true);
  }
});

test('GM merges the goblin bags back: confirmation, nothing lost', async ({ gm, gmApi }) => {
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');
  await rowAction(gm, 'Gobelin', 'Configurer');
  const cfg = gm.locator('.char-config');
  await cfg.getByRole('switch', { name: "Tous les jetons partagent l'inventaire" }).click();
  await cfg.getByRole('button', { name: 'Enregistrer' }).click();
  const confirm = gm.locator('.q-dialog').last();
  await expect(confirm).toContainText('Regrouper les inventaires');
  await expect(confirm).toContainText("Rien n'est perdu");
  await confirm.locator('button', { hasText: 'Regrouper' }).click();
  await expect.poll(async () => [await inventory(gmApi, cast.goblin.id), await inventory(gmApi, cast.goblin.id, cast.goblin1)],
    { message: 'bags joined on the character' }).toEqual(['Cordex2', 'Cordex2']);
});
