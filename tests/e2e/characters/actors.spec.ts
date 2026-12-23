// Actors panel, character form and settings, folders, wardrobe. GM + player.
import { readFileSync } from 'node:fs';
import { test, expect } from '../fixtures/test';
import type { Campaign, Cast } from '../fixtures/data';
import {
  actorRow, apiPath, box, characterOf, closeNotes, failOn, notes, openGame, openPanel, pickOption, pinia, rowAction, serverError, tokenMenu,
} from '../fixtures/helpers';

const icon = (n: number) => readFileSync(new URL(`../../../frontend/public/icons/apple-icon-${n}x${n}.png`, import.meta.url));
const CHARACTER = apiPath('/api/character');

test.describe.configure({ mode: 'serial' });

let c: Campaign;
let cast: Cast;

test.beforeAll(async ({ data, gmApi }) => {
  c = await data.campaign();
  cast = await data.cast(c);
  const wardrobe = await data.characterFolder(cast.aria.id, 'Tenues');
  await gmApi.upload(wardrobe, 'tenue-1.png', icon(120));
  await gmApi.upload(wardrobe, 'tenue-2.png', icon(152));
  await data.updateCharacter(cast.aria.id, { wardrobeFolderId: wardrobe });
  await data.character(c, 'Orc');
});

test('panel: named actions, place another token', async ({ gm, player }) => {
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(gm, 'Acteurs');

  const panel = gm.locator('.actors-panel');
  await expect(panel.locator('.ar')).toHaveCount(3);
  const rows = await panel.locator('.ar').evaluateAll((els) => els.map((r) => [...r.querySelectorAll('.ar-actions button')].map((x) => x.getAttribute('aria-label'))));
  for (const names of rows) {
    expect(names.length, 'at least two actions').toBeGreaterThanOrEqual(2);
    expect(names.every(Boolean), `every action named ${JSON.stringify(names)}`).toBe(true);
  }
  // The actions show on hover, and when the keyboard reaches them.
  const actions = actorRow(gm, 'Orc').locator('.ar-actions');
  await actorRow(gm, 'Orc').hover();
  await expect(actions).toHaveCSS('opacity', '1');
  await panel.getByLabel('Rechercher un personnage').hover();
  await expect(actions).toHaveCSS('opacity', '0');
  await actions.getByRole('button', { name: 'Configurer' }).focus();
  await expect(actions, 'shown to the keyboard').toHaveCSS('opacity', '1');
  await expect(panel.getByRole('button', { name: 'Nouveau dossier' })).toHaveCount(1);
  await expect(panel.getByRole('button', { name: 'Nouveau personnage' })).toContainText('Personnage');
  await expect(actorRow(gm, 'Aria')).toContainText('Sur ce niveau');

  // A character with one sheet per token can get more tokens; a shared-sheet one on the level cannot.
  const spawn = actorRow(gm, 'Gobelin').locator('button[aria-label="Placer un autre jeton sur ce niveau"]');
  await expect(spawn).toHaveCount(1);
  await expect(actorRow(gm, 'Aria').getByRole('button', { name: /^Placer/ })).toHaveCount(0);
  await actorRow(gm, 'Gobelin').hover();
  await spawn.click();
  await expect.poll(() => pinia(player, `(s.token.tokensByStage['${c.stageId}']||[]).filter(t => t.character.name === 'Gobelin').length`),
    { message: 'third goblin seen by the player' }).toBe(3);
  await closeNotes(gm);

  await panel.getByLabel('Rechercher un personnage').fill('zzz');
  await expect(panel).toContainText('Aucun résultat');
  await panel.getByRole('button', { name: 'Effacer la recherche' }).click();
  await expect(panel.locator('.ar')).toHaveCount(3);
});

test('create form: Escape, blank name, failure, created for the player', async ({ gm, player, accounts }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const dialog = gm.getByRole('dialog', { name: 'Nouveau personnage' });
  const newBtn = gm.locator('.actors-panel').getByRole('button', { name: 'Nouveau personnage' });
  const create = dialog.getByRole('button', { name: 'Créer', exact: true });

  await newBtn.click();
  await expect(dialog).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(dialog, 'Escape closes').toHaveCount(0);

  await newBtn.click();
  const owner = dialog.locator('.q-select').nth(1);
  await expect(owner).toContainText('Joueur (facultatif)');
  await expect(owner).toContainText('Aucun joueur (MJ)');

  let posts = 0;
  gm.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/api/character')) posts++; });
  await dialog.locator('.q-select').first().click();
  await pickOption(gm, 'PNJ');
  await dialog.locator('input').first().fill('   ');
  await create.click();
  await expect(dialog, 'blank name stopped before sending').toContainText('Nom requis');
  expect(posts).toBe(0);

  await dialog.locator('input').first().fill('Mage');
  await owner.click();
  await pickOption(gm, new RegExp(`^${accounts.player.pseudo}$`));
  await gm.route(CHARACTER, failOn('POST'));
  await create.click();
  await expect(dialog.locator('.dialog-error'), 'error in the dialog').toContainText('Erreur serveur simulée');
  await expect(dialog.locator('input').first(), 'name kept').toHaveValue('Mage');
  await gm.unroute(CHARACTER);

  await create.click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => (await characterOf<{ owner?: { pseudo?: string } }>(player, 'Mage'))?.owner?.pseudo,
    { message: 'created for the player in one go, seen by the player' }).toBe(accounts.player.pseudo);
  expect(await pinia(player, `JSON.stringify([s.character.currentCharacters, s.token.tokensByStage]).includes('@test.local')`),
    'the player never receives an email').toBe(false);
});

test('settings: Escape, named fields, blank name, failure, owner back to the GM', async ({ gm, player }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const dialog = gm.locator('.char-config');
  const save = dialog.getByRole('button', { name: 'Enregistrer' });

  await actorRow(gm, 'Mage').dblclick();
  await expect(dialog).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(dialog, 'Escape closes').toHaveCount(0);

  await rowAction(gm, 'Mage', 'Configurer');
  await dialog.locator('.q-tab', { hasText: 'Vision' }).click();
  await expect(dialog.locator('.q-tab-panel'), 'tab switch over').toHaveCount(1);
  const unnamed = await gm.evaluate(() => [...document.querySelectorAll('.char-config .q-tab-panel input:not(.q-toggle__native), .char-config .q-tab-panel [role=switch]')]
    .filter((i) => !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby')).length);
  expect(unnamed, 'Vision tab: every field named').toBe(0);

  await dialog.locator('.q-tab', { hasText: 'Général' }).click();
  await dialog.locator('input').first().fill('');
  await save.click();
  await expect(dialog, 'blank name refused').toContainText('Nom requis');
  expect(await characterOf(gm, 'Mage')).not.toBeNull();

  await dialog.locator('input').first().fill('Mage noir');
  await gm.route(CHARACTER, failOn('PUT'));
  await save.click();
  await expect(dialog.locator('.dialog-error')).toContainText('Erreur serveur simulée');
  await expect(dialog.locator('input').first(), 'edit kept').toHaveValue('Mage noir');
  await gm.unroute(CHARACTER);

  await dialog.locator('.q-select', { hasText: 'Propriétaire' }).click();
  await pickOption(gm, 'Aucun joueur (MJ)');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => {
    const m = await characterOf<{ owner?: { id?: string } }>(player, 'Mage noir');
    return m !== null && !m.owner?.id;
  }, { message: 'rename and owner change seen by the player' }).toBe(true);
});

test('deletions: player character asks for its name, GM character does not', async ({ gm, player, accounts }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const confirm = gm.locator('.confirm-dialog');
  const confirmBtn = confirm.locator('.seuil-dialog-danger');

  await rowAction(gm, 'Aria', 'Supprimer');
  await expect(confirm).toContainText(`« Aria » du joueur ${accounts.player.pseudo}`);
  await expect(confirm).toContainText('ses jetons, sur tous les niveaux');
  await expect(confirm).toContainText('Pour confirmer');
  await expect(confirmBtn).toBeDisabled();
  await confirm.locator('input').fill('Aria');
  await expect(confirmBtn, 'name typed').toBeEnabled();
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  await expect(confirm).toHaveCount(0);

  await rowAction(gm, 'Orc', 'Supprimer');
  await expect(confirm.locator('input'), 'no name to type').toHaveCount(0);
  await expect(confirmBtn).toBeEnabled();
  await confirmBtn.click();
  await expect.poll(() => characterOf(player, 'Orc'), { message: 'gone at the player' }).toBeNull();
});

test('folders: named actions, menus on screen, failed move, named deletion', async ({ gm }) => {
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');

  await gm.locator('.actors-panel').getByRole('button', { name: 'Nouveau dossier' }).click();
  const nameField = gm.getByRole('dialog', { name: 'Nouveau dossier' }).getByLabel('Nom du dossier');
  await nameField.fill('PNJ');
  await nameField.press('Enter');
  const more = gm.getByRole('button', { name: 'Actions du dossier « PNJ »' });
  await expect(more, 'folder "…" button named').toHaveCount(1);
  await closeNotes(gm);

  await actorRow(gm, 'Gobelin').click({ button: 'right' });
  const menu = await box(gm.locator('.q-menu').last());
  expect(menu.y, 'actor menu on screen').toBeGreaterThan(0);
  expect(menu.y + menu.height).toBeLessThanOrEqual(900);
  await gm.keyboard.press('Escape');
  const panel = await box(gm.locator('.sg-sidebar [role="tabpanel"]'));
  expect(panel.y + panel.height, 'side panel on screen').toBeLessThanOrEqual(900.5);

  await gm.route(CHARACTER, failOn('PUT'));
  await gm.evaluate(() => {
    const r = [...document.querySelectorAll('.ar')].find((x) => x.querySelector('.ar-name')?.textContent === 'Gobelin')!;
    const head = document.querySelector('.af-head')!;
    const dt = new DataTransfer();
    r.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }));
    head.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect.poll(() => notes(gm), { message: 'failed move: message' }).toContain('Erreur serveur simulée');
  expect((await characterOf<{ folderId?: string }>(gm, 'Gobelin'))?.folderId, 'goblin stays out').toBeFalsy();
  await gm.unroute(CHARACTER);
  await closeNotes(gm);

  await more.click();
  await gm.locator('.q-menu .q-item', { hasText: 'Supprimer le dossier' }).click();
  const confirm = gm.locator('.confirm-dialog');
  await expect(confirm).toContainText('Supprimer le dossier « PNJ »');
  await expect(confirm).toContainText('restent dans la liste');
  await confirm.locator('.seuil-dialog-danger').click();
  await expect.poll(() => pinia(gm, 's.character.folders.length'), { message: 'folder deleted' }).toBe(0);
});

test('wardrobe (player): named outfits, in the window, Escape, failure, outfit worn', async ({ gm, player }) => {
  await openGame(gm, c.id, { tokens: 1 });
  await openGame(player, c.id, { tokens: 1 });
  const panel = player.locator('.wardrobe-panel');
  const SKIN = apiPath('/wardrobe/skin');

  await tokenMenu(player, 125, 125, 'Garde-robe');
  await expect(panel).toHaveAttribute('aria-label', 'Garde-robe');
  await expect(panel.locator('.wardrobe-thumb')).toHaveCount(2);
  const names = await panel.locator('.wardrobe-thumb').evaluateAll((els) => els.map((x) => x.getAttribute('aria-label')));
  expect(names.every((n) => n?.startsWith('Tenue « ')), JSON.stringify(names)).toBe(true);
  const b = await box(panel);
  expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1440 && b.y + b.height <= 900, `inside the window ${JSON.stringify(b)}`).toBe(true);
  await player.keyboard.press('Escape');
  await expect(panel, 'Escape closes').toHaveCount(0);

  await tokenMenu(player, 125, 125, 'Garde-robe');
  await player.route(SKIN, (r) => r.fulfill(serverError));
  await panel.locator('.wardrobe-thumb').nth(1).click();
  await expect(player.locator('.wardrobe-error'), 'failure shown in the panel').toContainText('Erreur serveur simulée');
  await expect(panel).toBeVisible();
  await player.unroute(SKIN);

  await panel.locator('.wardrobe-thumb').nth(1).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => pinia(gm, `s.character.currentCharacters.find(c => c.id === '${cast.aria.id}')?.tokenMediaFileId ?? null`),
    { message: 'outfit worn, seen by the GM' }).not.toBeNull();
});
