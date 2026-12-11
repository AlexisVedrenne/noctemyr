// The campaigns page ("Le Seuil"): I run / I play, status filter, search, and the
// GM's settings and deletion from the row.
import { test, expect } from './fixtures/test';
import type { Campaign } from './fixtures/data';

let camp: Campaign;

test.beforeAll(async ({ data }) => {
  camp = await data.campaign();
});

test('GM: the table under "I run", status filter and search, clearing them', async ({ gm }) => {
  await gm.goto('/#/campaign');
  await expect(gm.getByRole('heading', { level: 1, name: 'Vos campagnes' })).toBeVisible();
  await expect(gm.getByRole('tab', { name: /Je mène/ })).toHaveAttribute('aria-selected', 'true');
  const row = gm.locator('.table-row', { hasText: camp.name });
  await expect(row).toBeVisible();
  await expect(gm.getByRole('link', { name: `Jouer — ${camp.name}` })).toBeVisible();

  // Running campaigns only: still there; ended only: gone, said, cleared.
  await gm.getByRole('button', { name: /^En cours/ }).click();
  await expect(row).toBeVisible();
  await gm.getByRole('button', { name: /^Terminée/ }).click();
  await expect(row).toHaveCount(0);
  await expect(gm.getByText('Aucune campagne ne correspond.')).toBeVisible();
  await gm.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(row).toBeVisible();

  const search = gm.getByRole('textbox', { name: 'Rechercher une campagne (nom, univers, MJ)' });
  await search.fill('zzz introuvable');
  await expect(row).toHaveCount(0);
  await search.fill(camp.name);
  await expect(row).toBeVisible();
});

test('GM: settings from the row (Escape closes them), deletion asks for the name', async ({ gm, data }) => {
  const doomed = await data.campaign();
  await gm.goto('/#/campaign');
  await gm.locator('.table-row', { hasText: camp.name }).hover();
  await gm.getByRole('button', { name: `Paramètres — ${camp.name}` }).click();
  const settings = gm.locator('.campaign-settings-dialog');
  await expect(settings).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(settings).toHaveCount(0);

  const row = gm.locator('.table-row', { hasText: doomed.name });
  await row.hover();
  await gm.getByRole('button', { name: `Supprimer — ${doomed.name}` }).click();
  const confirm = gm.getByRole('button', { name: 'Supprimer la campagne' });
  await expect(confirm).toBeDisabled();
  await gm.getByLabel(`Pour confirmer, tapez « ${doomed.name} » :`).fill(doomed.name);
  await confirm.click();
  await expect(row).toHaveCount(0);
});

test('player: "I play", the GM named, no GM tools', async ({ player }) => {
  await player.goto('/#/campaign');
  await expect(player.getByRole('tab', { name: /Je joue/ })).toHaveAttribute('aria-selected', 'true');
  const row = player.locator('.table-row', { hasText: camp.name });
  await expect(row).toContainText('MJ : e2e-mj');
  await row.hover();
  await expect(player.getByRole('button', { name: `Paramètres — ${camp.name}` })).toHaveCount(0);
  await expect(player.getByRole('button', { name: `Supprimer — ${camp.name}` })).toHaveCount(0);
});
