// Character types belong to an account and are managed from the "Type de
// personnage" list of the character dialog: create (name + Enter), rename,
// delete (with a replacement when used). An invited GM uses the world owner's
// types without managing them. No types tab in the profile.
import { test, expect } from '../fixtures/test';
import { unique, type Campaign, type Cast } from '../fixtures/data';
import { actorRow, openGame, openPanel } from '../fixtures/helpers';

test.describe.configure({ mode: 'serial' });

let c: Campaign;
let cast: Cast;
let humanoid: string;

test.beforeAll(async ({ data, accounts }) => {
  c = await data.campaign({ invitedGmId: accounts.admin.id });
  humanoid = unique('Humanoïde');
  const typeId = await data.characterType(humanoid);
  cast = await data.cast(c, { typeId });
});

test('profile has no types tab', async ({ gm }) => {
  await gm.goto('/#/app/home');
  await gm.locator('.rail-profile').click();
  await expect(gm.locator('.profile-dialog')).toBeVisible();
  await expect(gm.locator('.profile-dialog .q-tab', { hasText: 'Types de personnage' })).toHaveCount(0);
});

test('world owner: create, rename, delete, delete with replacement', async ({ gm, gmApi }) => {
  const beast = unique('Bête');
  const wild = unique('Bête sauvage');
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');
  await gm.locator('.actors-panel').getByRole('button', { name: 'Nouveau personnage' }).click();
  const form = gm.getByRole('dialog', { name: 'Nouveau personnage' });
  const typeField = form.locator('.q-select').first();
  const menu = gm.locator('.q-menu');
  // Opens the type list unless it is already open (after a creation it stays open).
  const openList = async () => {
    if (!(await menu.first().isVisible().catch(() => false))) await typeField.click();
    await expect(menu.first()).toBeVisible();
  };
  const listNames = async () => (await gm.locator('.q-menu .q-item .q-item__section--main').allInnerTexts()).map((s) => s.trim());

  await expect(form, 'hint to create a type').toContainText('Tapez un nom puis Entrée pour créer un type');
  await form.locator('input').first().fill('Wyverne');
  await openList();
  const names = await listNames();
  for (const n of ['Créature', humanoid, 'Personnage joueur', 'PNJ']) expect(names, 'the campaign\'s types').toContain(n);
  await expect(menu.locator('button[aria-label="Renommer PNJ"]'), 'rename named').toHaveCount(1);
  await expect(menu.locator('button[aria-label="Supprimer PNJ"]'), 'delete named').toHaveCount(1);

  // Create: name + Enter creates and picks it, without submitting the character form.
  await gm.keyboard.type(beast);
  await gm.keyboard.press('Enter');
  await expect(typeField).toContainText(beast);
  const count = (await gmApi.must<unknown[]>('GET', `/character/all/campaign/${c.id}`)).length;
  expect(count, 'Enter in the list does not create the character').toBe(2);
  await expect(form).toBeVisible();

  // Rename: taken name refused in the dialog, then renamed.
  await openList();
  await menu.locator(`button[aria-label="Renommer ${beast}"]`).click();
  const rename = gm.getByRole('dialog', { name: 'Renommer le type' });
  await expect(rename.locator('input')).toHaveValue(beast);
  await rename.locator('input').fill('PNJ');
  await rename.locator('button[type=submit]').click();
  await expect(rename.locator('.dialog-error')).toContainText('Vous avez déjà un type de ce nom');
  await expect(rename.locator('input'), 'name kept').toHaveValue('PNJ');
  await rename.locator('input').fill(wild);
  await rename.locator('button[type=submit]').click();
  await expect(rename).toHaveCount(0);
  await expect(typeField).toContainText(wild);

  // Delete an unused type: plain confirmation.
  await openList();
  await menu.locator(`button[aria-label="Supprimer ${wild}"]`).click();
  const confirm = gm.getByRole('alertdialog', { name: 'Supprimer le type' });
  await expect(confirm).toContainText('Aucun personnage ne l’utilise');
  await confirm.getByRole('button', { name: 'Supprimer le type' }).click();
  await expect(confirm).toHaveCount(0);
  await openList();
  expect(await listNames(), 'deleted').not.toContain(wild);
  await gm.keyboard.press('Escape');
  await expect(menu, 'list closed').toHaveCount(0);

  // Delete a used type: asks for a replacement.
  await openList();
  await menu.locator(`button[aria-label="Supprimer ${humanoid}"]`).click();
  await expect(confirm).toContainText('utilisé par 2 personnages');
  await expect(confirm.locator('.q-select')).toHaveCount(1);
  await confirm.locator('.q-select').click();
  await gm.locator('.q-menu .q-item', { hasText: 'PNJ' }).last().click();
  await confirm.getByRole('button', { name: 'Remplacer et supprimer' }).click();
  await expect(confirm).toHaveCount(0);
  await expect.poll(async () => (await gmApi.must<{ type?: { name?: string } }>('GET', `/character/${cast.goblin.id}`)).type?.name,
    { message: 'its characters moved to "PNJ"' }).toBe('PNJ');

  await gm.keyboard.press('Escape');
  await gm.keyboard.press('Escape');
  await expect(actorRow(gm, 'Gobelin'), 'panel shows the new type').toContainText('PNJ');
});

test('invited GM: the owner\'s types, no management', async ({ admin }) => {
  await openGame(admin, c.id);
  await openPanel(admin, 'Acteurs');
  await admin.locator('.actors-panel').getByRole('button', { name: 'Nouveau personnage' }).click();
  const form = admin.getByRole('dialog', { name: 'Nouveau personnage' });
  await expect(form).toBeVisible();
  await expect(form, 'no "create a type" hint').not.toContainText('Tapez un nom puis Entrée');
  await form.locator('.q-select').first().click();
  await expect(admin.locator('.q-menu')).toBeVisible();
  const items = (await admin.locator('.q-menu .q-item').allInnerTexts()).map((s) => s.trim());
  expect(items.some((o) => o.includes('PNJ')), JSON.stringify(items)).toBe(true);
  expect(items.some((o) => o.includes(humanoid)), 'deleted type gone').toBe(false);
  await expect(admin.locator('.q-menu button[aria-label^="Renommer"], .q-menu button[aria-label^="Supprimer"]')).toHaveCount(0);
});
