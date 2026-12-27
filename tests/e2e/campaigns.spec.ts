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

test('GM in English: the generic system has an English name', async ({ gm }) => {
  await gm.goto('/#/campaign');
  await gm.evaluate(() => localStorage.setItem('noctaris_locale', 'en'));
  await gm.reload();
  await gm.getByRole('button', { name: 'Create a campaign' }).first().click();
  await expect(gm.locator('.system-card-name')).toHaveText('Generic');
});

test('GM: a new campaign picks its game system in the picker (list, genres, rules, search in the page)', async ({ gm, data }) => {
  await gm.goto(`/#/world/detail/${camp.worldId}?tab=campaigns`);
  await gm.getByRole('button', { name: 'Créer une campagne' }).click();
  const form = gm.getByRole('dialog', { name: 'Nouvelle campagne' });
  // The generic system chosen by default, shown as a card.
  await expect(form.locator('.system-card-name')).toHaveText('Générique');
  await form.getByRole('button', { name: /Changer de système de jeu/ }).click();

  const picker = gm.getByRole('dialog', { name: 'Choisir le système de jeu' });
  const list = picker.getByRole('listbox', { name: 'Systèmes proposés' });
  await expect(list.getByRole('option', { name: /Générique/ })).toHaveAttribute('aria-selected', 'true');
  await expect(picker.getByRole('heading', { level: 3, name: 'Générique' })).toBeVisible();

  // Search with no match, cleared; a genre keeps only its systems.
  const search = picker.getByRole('searchbox', { name: 'Chercher un système' });
  await search.fill('zzz introuvable');
  await expect(picker.getByText('Aucun système ne correspond.')).toBeVisible();
  await picker.getByRole('button', { name: 'Effacer la recherche' }).click();
  await picker.getByRole('button', { name: 'Shōnen' }).click();
  await expect(list.getByRole('option')).toHaveCount(1);
  await picker.getByRole('button', { name: 'Shōnen' }).click();
  await expect(list.getByRole('option', { name: /Les Cendres/ })).toBeVisible();

  // Keyboard: arrows move the preview; a click on Vestigia shows its rules.
  await list.focus();
  await gm.keyboard.press('Home');
  await gm.keyboard.press('ArrowDown');
  await expect(list.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
  await list.getByRole('option', { name: /Vestigia/ }).click();
  await expect(picker.getByRole('heading', { level: 3, name: 'Vestigia' })).toBeVisible();

  // Table of contents: a section reached, named in the sticky bar.
  const tocBtn = picker.getByRole('button', { name: /Sommaire/ });
  await tocBtn.click();
  await picker.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: '5. Paliers de difficulté' }).click();
  await expect(picker.getByRole('heading', { level: 2, name: '5. Paliers de difficulté' })).toBeInViewport();
  await expect(tocBtn).toContainText('5. Paliers de difficulté');

  // Search in the page: matches counted, Enter goes to the next; Escape closes the search, not the window.
  await picker.getByRole('button', { name: 'Chercher dans la page' }).click();
  const inPage = picker.getByRole('searchbox', { name: 'Chercher dans la page' });
  await inPage.fill('affinite');
  await expect(picker.locator('.doc-search-count')).toHaveText(/^\d+ \/ \d+$/);
  const before = await picker.locator('.doc-search-count').textContent();
  await inPage.press('Enter');
  await expect(picker.locator('.doc-search-count')).not.toHaveText(before ?? '');
  await inPage.press('Escape');
  await expect(inPage).toHaveCount(0);
  await expect(picker).toBeVisible();

  await picker.getByRole('button', { name: 'Choisir ce système' }).click();
  await expect(picker).toHaveCount(0);
  await expect(form.locator('.system-card-name')).toHaveText('Vestigia');

  const name = `Table Vestigia ${Date.now().toString(36)}`;
  await form.getByRole('textbox', { name: /Nom de la campagne/ }).fill(name);
  await form.getByRole('button', { name: 'Créer la campagne' }).click();
  await expect(form).toHaveCount(0);
  const all = await data.gmApi.must<{ owned: { name: string; gameSystemKey: string }[] }>('GET', '/campaign/all');
  expect(all.owned.find((c) => c.name === name)?.gameSystemKey).toBe('vestigia');
});

test('GM: the generic system\'s editor (full screen, live preview): a stat, a 5E modifier, then roll under, saved', async ({ gm, data, gmApi }) => {
  const gc = await data.campaign({ gameSystemKey: 'generic' });
  await gm.goto('/#/campaign');
  await gm.locator('.table-row', { hasText: gc.name }).hover();
  await gm.getByRole('button', { name: `Paramètres — ${gc.name}` }).click();
  const settings = gm.locator('.campaign-settings-dialog');
  await settings.getByRole('tab', { name: 'Système' }).click();
  // The tab sums the game up; the editor opens full screen.
  await expect(settings.getByText('Réglages du système générique')).toBeVisible();
  await expect(settings.locator('.gen-summary')).toContainText('Force, Agilité, Esprit, Présence');
  await settings.getByRole('button', { name: "Ouvrir l'éditeur du jeu" }).click();
  const editor = gm.getByRole('dialog', { name: 'Votre jeu' });
  const save = editor.getByRole('button', { name: 'Enregistrer les réglages' });
  await expect(save).toBeDisabled();
  const preview = editor.locator('.gse-sheet');

  // A line in the first group: the new line has the cursor, its name is typed straight away; the preview follows.
  await editor.getByRole('button', { name: 'Ajouter une ligne' }).first().click();
  await gm.keyboard.type('Chance');
  await expect(preview.locator('.g-medal-name', { hasText: 'Chance' })).toBeVisible();

  // 5E modifier on the first group: the medallion shows the bonus, the value in small (sample 15 -> +2).
  await editor.getByRole('combobox', { name: 'Bonus ajouté au dé' }).first().click();
  await gm.locator('.q-menu .q-item', { hasText: 'Façon 5E' }).click();
  await expect(preview.locator('.g-medal').first().locator('.g-medal-main')).toHaveText('+2');
  await expect(preview.locator('.g-medal').first().locator('.g-medal-sub')).toHaveText('15');
  await expect(editor.locator('.gse-rolls')).toContainText('1d20+2');

  // HP maximum from a stat: 10 + Force (sample 15) x 2 = 40 in the preview.
  await editor.getByRole('combobox', { name: 'Maximum des PV' }).click();
  await gm.locator('.q-menu .q-item', { hasText: /^Force/ }).click();
  await editor.getByRole('spinbutton', { name: 'Facteur' }).first().fill('2');
  await expect(preview.locator('.g-res-row').first().locator('.g-max')).toHaveText('40');

  // Escape with changes asks first (once the list is closed: an open list keeps the key); kept.
  await expect(gm.locator('.q-menu')).toHaveCount(0);
  await gm.keyboard.press('Escape');
  const ask = gm.getByRole('alertdialog', { name: /Abandonner/ });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Annuler' }).click();
  await expect(editor).toBeVisible();

  // Then "under the value" with a d100.
  await editor.getByRole('button', { name: 'Sous la valeur' }).click();
  await expect(editor.getByText('Un jet = 1d100, réussi si')).toBeVisible();
  await save.click();
  await expect(editor).toHaveCount(0);
  const cfg = JSON.parse((await gmApi.must<{ gameSystemConfig: string }>('GET', `/campaign/${gc.id}`)).gameSystemConfig);
  expect(cfg.rollMode).toBe('under');
  expect(cfg.groups[0].modifier).toBe('dnd');
  expect(cfg.hp).toMatchObject({ statId: 'force', factor: 2 });
  expect(cfg.groups[0].stats.map((s: { name: string }) => s.name)).toContain('Chance');
  await expect(settings.locator('.gen-summary')).toContainText('Chance');
});
