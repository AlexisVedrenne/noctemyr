// The worlds pages ("Le Seuil"): the list (filters, search, the owner's edit and
// delete on the tile) and a world's page.
import { test, expect } from './fixtures/test';
import type { Campaign } from './fixtures/data';

let camp: Campaign;
let worldName: string;

test.beforeAll(async ({ data }) => {
  camp = await data.campaign();
  worldName = (await data.gmApi.must<{ name: string }>('GET', `/world/${camp.worldId}`)).name;
});

test('list: the owner sees the world under "Yours", search and filters clear', async ({ gm }) => {
  await gm.goto('/#/world');
  await expect(gm.getByRole('heading', { level: 1, name: 'Vos univers' })).toBeVisible();
  const tile = gm.locator('.world-tile', { hasText: worldName });
  await expect(tile).toBeVisible();
  await expect(tile).toContainText('Le vôtre');

  await gm.getByRole('button', { name: /^Partagés avec vous/ }).click();
  await expect(tile).toHaveCount(0);
  await gm.getByRole('button', { name: /^Les vôtres/ }).click();
  await expect(tile).toBeVisible();

  const search = gm.getByRole('textbox', { name: 'Rechercher un univers (nom, description)' });
  await search.fill('zzz introuvable');
  await expect(gm.getByText('Aucun univers ne correspond.')).toBeVisible();
  await gm.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(tile).toBeVisible();
  await expect(gm.getByRole('button', { name: /^Tous/ })).toHaveAttribute('aria-pressed', 'true');
});

test('list: edit opens the form filled in; deletion asks for the name', async ({ gm, data }) => {
  const doomed = await data.gmApi.must<{ id: string }>('POST', '/world', { name: `Monde condamné ${Date.now().toString(36)}`, description: 'e2e', owner: { id: data.gm.id } });
  const doomedName = (await data.gmApi.must<{ name: string }>('GET', `/world/${doomed.id}`)).name;
  await gm.goto('/#/world');
  await gm.locator('.world-tile', { hasText: worldName }).hover();
  await gm.getByRole('button', { name: `Modifier — ${worldName}` }).click();
  await expect(gm.getByRole('textbox', { name: "Nom de l'univers *" })).toHaveValue(worldName);
  await gm.keyboard.press('Escape');

  const tile = gm.locator('.world-tile', { hasText: doomedName });
  await tile.hover();
  await gm.getByRole('button', { name: `Supprimer — ${doomedName}` }).click();
  const confirm = gm.getByRole('button', { name: "Supprimer l'univers" });
  await expect(confirm).toBeDisabled();
  await gm.getByLabel(`Pour confirmer, tapez « ${doomedName} » :`).fill(doomedName);
  await confirm.click();
  await expect(tile).toHaveCount(0);
});

test('list: a player sees the world as shared, without the owner tools', async ({ player }) => {
  await player.goto('/#/world');
  const tile = player.locator('.world-tile', { hasText: worldName });
  await expect(tile).toContainText('Partagé avec vous');
  await tile.hover();
  await expect(player.getByRole('button', { name: `Modifier — ${worldName}` })).toHaveCount(0);
  await expect(player.getByRole('button', { name: `Supprimer — ${worldName}` })).toHaveCount(0);
});
