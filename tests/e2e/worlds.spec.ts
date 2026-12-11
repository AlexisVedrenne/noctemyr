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

test('page: the stage, its numbers open their tab, campaigns as banners, members', async ({ gm }) => {
  await gm.goto(`/#/world/detail/${camp.worldId}`);
  await expect(gm.getByRole('heading', { level: 1, name: worldName })).toBeVisible();
  await expect(gm.getByRole('button', { name: "Modifier l'univers" })).toBeVisible();

  // "1 campagne" in gold opens the Campaigns tab (kept in the address).
  await gm.getByRole('button', { name: /^1\s*campagne$/ }).click();
  await expect(gm.getByRole('tab', { name: /Campagnes/ })).toHaveAttribute('aria-selected', 'true');
  await expect(gm).toHaveURL(/tab=campaigns/);
  await expect(gm.locator('.table-row', { hasText: camp.name })).toBeVisible();
  await expect(gm.getByRole('button', { name: 'Créer une campagne' })).toBeVisible();

  await gm.getByRole('tab', { name: /Membres/ }).click();
  const member = gm.locator('.member', { hasText: 'e2e-joueur' });
  await expect(member).toContainText('Joueur');
  await expect(member).toContainText(camp.name);
  await expect(gm.locator('.member--owner')).toContainText('e2e-mj');
});

test('page: lore as manuscripts, timeline events with their tools, private ones hidden from players', async ({ gm, player, data }) => {
  const api = data.gmApi;
  const title = `Chronique ${Date.now().toString(36)}`;
  await api.must('POST', `/world/${camp.worldId}/lore`, { title, content: '', isPublic: true, tags: [], order: 0 });
  const pub = `Fondation ${Date.now().toString(36)}`;
  const secret = `Complot ${Date.now().toString(36)}`;
  await api.must('POST', `/world/${camp.worldId}/timeline`, { fictiveDate: 'An 1', sortOrder: 0, title: pub, description: '<p>Le début.</p>', isPublic: true });
  await api.must('POST', `/world/${camp.worldId}/timeline`, { fictiveDate: 'An 2', sortOrder: 1, title: secret, description: '', isPublic: false });

  await gm.goto(`/#/world/detail/${camp.worldId}`);
  const page = gm.locator('.page', { hasText: title });
  await expect(page.locator('.cap')).toHaveText('C');
  await expect(page).toContainText('À écrire…');

  await gm.getByRole('tab', { name: /Chronologie/ }).click();
  const ev = gm.locator('.event', { hasText: pub });
  await expect(ev.locator('.date')).toHaveText('An 1');
  await expect(ev).toContainText('Le début.');
  const hidden = gm.locator('.event', { hasText: secret });
  await expect(hidden).toHaveClass(/event--private/);

  await player.goto(`/#/world/detail/${camp.worldId}?tab=timeline`);
  await expect(player.locator('.event', { hasText: pub })).toBeVisible();
  await expect(player.locator('.event', { hasText: secret })).toHaveCount(0);
  await expect(player.getByRole('button', { name: "Modifier l'univers" })).toHaveCount(0);
  await expect(player.getByRole('button', { name: `Supprimer — ${pub}` })).toHaveCount(0);

  // The GM deletes the secret one from its card.
  await hidden.hover();
  await gm.getByRole('button', { name: `Supprimer — ${secret}` }).click();
  await gm.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(hidden).toHaveCount(0);
});
