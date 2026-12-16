// Actors panel, character form and settings, folders, wardrobe. GM + player.
import { readFileSync } from 'node:fs';
import { test, expect } from '../fixtures/test';
import type { Campaign, Cast } from '../fixtures/data';
import {
  actorRow, apiPath, box, characterOf, closeNotes, failOn, notes, openGame, openPanel, pickOption, pinia, serverError, tokenMenu,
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

test.fixme('panel: named actions, place another token', async ({ gm, player }) => {
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(gm, 'Acteurs');

  const rows = await gm.evaluate(() => [...document.querySelectorAll('.actor-item')].map((r) => ({
    opacity: getComputedStyle(r.querySelector('.actor-actions')!).opacity,
    names: [...r.querySelectorAll('.actor-actions button')].map((x) => x.getAttribute('aria-label')),
  })));
  expect(rows.length, 'rows').toBeGreaterThanOrEqual(3);
  for (const r of rows) {
    expect(r.opacity, 'row actions always visible').toBe('1');
    expect(r.names.length, 'at least two named actions').toBeGreaterThanOrEqual(2);
    expect(r.names.every(Boolean), 'every action named').toBe(true);
  }
  await expect(gm.locator('.actors-panel input[aria-label="Rechercher un personnage"]')).toHaveCount(1);
  await expect(gm.locator('.actors-panel .btn-folder[aria-label="Nouveau dossier"]')).toHaveCount(1);
  await expect(gm.locator('.actors-panel .btn-create')).toContainText('Personnage');
  await expect(actorRow(gm, 'Aria')).toContainText('Sur ce niveau');

  // A character with one sheet per token can get more tokens; a shared-sheet one on the level cannot.
  const spawn = actorRow(gm, 'Gobelin').locator('button[aria-label="Placer un autre jeton sur ce niveau"]');
  await expect(spawn).toHaveCount(1);
  await expect(actorRow(gm, 'Aria').locator('.action-btn--primary')).toHaveCount(0);
  await spawn.click();
  await expect.poll(() => pinia(player, `(s.token.tokensByStage['${c.stageId}']||[]).filter(t => t.character.name === 'Gobelin').length`),
    { message: 'third goblin seen by the player' }).toBe(3);
  await closeNotes(gm);

  await gm.locator('.actors-panel .search-input').fill('zzz');
  await expect(gm.locator('.actors-panel .empty-state')).toContainText('Aucun résultat');
  await gm.locator('.actors-panel .search-clear').click();
});

test.fixme('create form: Escape, blank name, failure, created for the player', async ({ gm, player, accounts }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const dialog = gm.locator('.char-dialog');

  await gm.locator('.actors-panel .btn-create').click();
  await expect(dialog).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(dialog, 'Escape closes').toHaveCount(0);

  await gm.locator('.actors-panel .btn-create').click();
  const owner = dialog.locator('.q-select').nth(1);
  await expect(owner).toContainText('Joueur (facultatif)');
  await expect(owner).toContainText('Aucun joueur (MJ)');

  let posts = 0;
  gm.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/api/character')) posts++; });
  await dialog.locator('.q-select').first().click();
  await pickOption(gm, 'PNJ');
  await dialog.locator('input').first().fill('   ');
  await dialog.locator('.btn-submit').click();
  await expect(dialog, 'blank name stopped before sending').toContainText('Nom requis');
  expect(posts).toBe(0);

  await dialog.locator('input').first().fill('Mage');
  await owner.click();
  await pickOption(gm, new RegExp(`^${accounts.player.pseudo}$`));
  await gm.route(CHARACTER, failOn('POST'));
  await dialog.locator('.btn-submit').click();
  await expect(dialog.locator('.dialog-error'), 'error in the dialog').toContainText('Erreur serveur simulée');
  await expect(dialog.locator('input').first(), 'name kept').toHaveValue('Mage');
  await gm.unroute(CHARACTER);

  await dialog.locator('.btn-submit').click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => (await characterOf<{ owner?: { pseudo?: string } }>(player, 'Mage'))?.owner?.pseudo,
    { message: 'created for the player in one go, seen by the player' }).toBe(accounts.player.pseudo);
  expect(await pinia(player, `JSON.stringify([s.character.currentCharacters, s.token.tokensByStage]).includes('@test.local')`),
    'the player never receives an email').toBe(false);
});

test.fixme('settings: Escape, named fields, blank name, failure, owner back to the GM', async ({ gm, player }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const dialog = gm.locator('.char-config-dialog');

  await actorRow(gm, 'Mage').dblclick();
  await expect(dialog).toBeVisible();
  await gm.keyboard.press('Escape');
  await expect(dialog, 'Escape closes').toHaveCount(0);

  await actorRow(gm, 'Mage').locator('button[aria-label="Configurer"]').click();
  await dialog.locator('.q-tab', { hasText: 'Vision' }).click();
  await expect(dialog.locator('.q-tab-panel'), 'tab switch over').toHaveCount(1);
  const unnamed = await gm.evaluate(() => [...document.querySelectorAll('.char-config-dialog .q-tab-panel input:not(.q-toggle__native), .char-config-dialog .q-tab-panel [role=switch]')]
    .filter((i) => !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby')).length);
  expect(unnamed, 'Vision tab: every field named').toBe(0);

  await dialog.locator('.q-tab', { hasText: 'Général' }).click();
  await dialog.locator('input').first().fill('');
  await dialog.locator('.btn-submit').click();
  await expect(dialog.locator('.dialog-error'), 'blank name refused').toContainText('Nom requis');
  expect(await characterOf(gm, 'Mage')).not.toBeNull();

  await dialog.locator('input').first().fill('Mage noir');
  await gm.route(CHARACTER, failOn('PUT'));
  await dialog.locator('.btn-submit').click();
  await expect(dialog.locator('.dialog-error')).toContainText('Erreur serveur simulée');
  await expect(dialog.locator('input').first(), 'edit kept').toHaveValue('Mage noir');
  await gm.unroute(CHARACTER);

  await dialog.locator('.q-select').last().click();
  await pickOption(gm, 'Aucun joueur (MJ)');
  await dialog.locator('.btn-submit').click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => {
    const m = await characterOf<{ owner?: { id?: string } }>(player, 'Mage noir');
    return m !== null && !m.owner?.id;
  }, { message: 'rename and owner change seen by the player' }).toBe(true);
});

test.fixme('deletions: player character asks for its name, GM character does not', async ({ gm, player, accounts }) => {
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Acteurs');
  const confirm = gm.locator('.confirm-dialog');
  const confirmBtn = confirm.locator('.seuil-dialog-danger');

  await actorRow(gm, 'Aria').locator('button[aria-label="Supprimer"]').click();
  await expect(confirm).toContainText(`« Aria » du joueur ${accounts.player.pseudo}`);
  await expect(confirm).toContainText('ses jetons, sur tous les niveaux');
  await expect(confirm).toContainText('Pour confirmer');
  await expect(confirmBtn).toBeDisabled();
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  await expect(confirm).toHaveCount(0);

  await actorRow(gm, 'Orc').locator('button[aria-label="Supprimer"]').click();
  await expect(confirm.locator('input'), 'no name to type').toHaveCount(0);
  await expect(confirmBtn).toBeEnabled();
  await confirmBtn.click();
  await expect.poll(() => characterOf(player, 'Orc'), { message: 'gone at the player' }).toBeNull();
});

test.fixme('folders: named actions, menus on screen, failed move, named deletion', async ({ gm }) => {
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');

  await gm.locator('.actors-panel .btn-folder').click();
  const nameField = gm.locator('.q-dialog').last().getByLabel('Nom du dossier');
  await nameField.fill('PNJ');
  await nameField.press('Enter');
  const more = gm.locator('.folder-more[aria-label="Actions du dossier « PNJ »"]');
  await expect(more, 'folder "…" button named').toHaveCount(1);
  await closeNotes(gm);

  await actorRow(gm, 'Gobelin').click({ button: 'right' });
  const menu = await box(gm.locator('.q-menu').last());
  expect(menu.y, 'actor menu on screen').toBeGreaterThan(0);
  expect(menu.y + menu.height).toBeLessThanOrEqual(900);
  await gm.keyboard.press('Escape');
  const panel = await box(gm.locator('.side-panel'));
  expect(panel.y + panel.height, 'side panel on screen').toBeLessThanOrEqual(900.5);

  await gm.route(CHARACTER, failOn('PUT'));
  await gm.evaluate(() => {
    const r = [...document.querySelectorAll('.actor-item')].find((x) => x.querySelector('.actor-name')?.textContent === 'Gobelin')!;
    const head = document.querySelector('.folder-header')!;
    const dt = new DataTransfer();
    r.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }));
    head.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect.poll(() => notes(gm), { message: 'failed move: message' }).toContain('Erreur serveur simulée');
  expect((await characterOf<{ folderId?: string }>(gm, 'Gobelin'))?.folderId, 'goblin stays out').toBeFalsy();
  await gm.unroute(CHARACTER);
  await closeNotes(gm);

  await more.click();
  await gm.locator('.q-menu .ctx-item--danger').last().click();
  const confirm = gm.locator('.confirm-dialog');
  await expect(confirm).toContainText('Supprimer le dossier « PNJ »');
  await expect(confirm).toContainText('restent dans la liste');
  await confirm.locator('.seuil-dialog-danger').click();
  await expect.poll(() => pinia(gm, 's.character.folders.length'), { message: 'folder deleted' }).toBe(0);
});

test.fixme('wardrobe (player): named outfits, in the window, Escape, failure, outfit worn', async ({ gm, player }) => {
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
