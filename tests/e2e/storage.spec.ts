// Disk space per account: limit set in the administration, seen in the profile, a refusal explained, room made.
import { test, expect } from './fixtures/test';
import { unique } from './fixtures/data';
import { Api } from './fixtures/api';
import { FRONT, LOCALE, PASSWORD, VIEWPORT } from './fixtures/env';

const sound = Buffer.alloc(700 * 1024);

test.afterAll(async ({ accounts }) => {
  await new Api(accounts.admin.token).must('PUT', '/admin/settings', { accountStorageLimitMb: 0 });
});

test('limit of the instance and of an account, then the profile: refused, file deleted, accepted', async ({ browser, admin, accounts, pageErrors }) => {
  const adminApi = new Api(accounts.admin.token);
  await adminApi.must('PUT', '/admin/settings', { accountStorageLimitMb: 0 });
  const pseudo = unique('stock').replace(/\s+/g, '-');
  await adminApi.must('POST', '/auth/register', {
    pseudo, password: PASSWORD, firstName: 'Stock', lastName: 'Age', email: `${pseudo}@test.local`,
    roles: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }],
  });

  // The limit of the instance.
  await admin.goto('/#/admin');
  const block = admin.getByRole('region', { name: 'Espace de stockage' });
  await expect(block.getByText(/Libre sur le disque : .+ Go/)).toBeVisible();
  const limit = block.getByRole('spinbutton', { name: 'Limite par compte' });
  await expect(limit).toHaveValue('0');
  const save = block.getByRole('button', { name: 'Sauvegarder' });
  await limit.fill('-3');
  await expect(block.getByText('Un nombre entier, 0 ou plus.')).toBeVisible();
  await expect(save).toBeDisabled();
  await limit.fill('5');
  await save.click();
  await expect(save).toBeDisabled();
  expect((await adminApi.must<{ accountStorageLimitMb: number }>('GET', '/admin/settings')).accountStorageLimitMb).toBe(5);

  // Its own limit for one account.
  await admin.getByRole('button', { name: `Modifier ${pseudo}` }).click();
  const dialog = admin.getByRole('dialog', { name: pseudo });
  await expect(dialog.getByText('utilisés sur 5 Mo')).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Limite de ce compte' }).click();
  await admin.getByRole('option', { name: 'Une limite propre' }).click();
  await dialog.getByRole('spinbutton', { name: 'Limite propre' }).fill('1');
  await expect(dialog.getByText('utilisés sur 1 Mo')).toBeVisible();
  await dialog.getByRole('button', { name: 'Sauvegarder' }).click();
  await expect(dialog).toHaveCount(0);

  // The account fills most of it.
  const { token, user } = await Api.login(pseudo, PASSWORD);
  const api = new Api(token);
  const world = await api.must<{ id: string }>('POST', '/world', { name: unique('Monde'), description: 'e2e', owner: { id: user.id } });
  const { folder } = await api.must<{ folder: { id: string } }>('POST', '/media/folder', { entityId: world.id, entityType: 'World', name: 'Sons', parentId: null });
  await api.upload(folder.id, 'tambours.mp3', sound, 'audio/mpeg');
  await expect(api.upload(folder.id, 'cors.mp3', sound, 'audio/mpeg')).rejects.toThrow(/413.*Plus assez d'espace/);

  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`storage: ${e.message}`));
  await page.goto('/#/');
  await page.getByRole('textbox', { name: 'Identifiant', exact: true }).fill(pseudo);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.locator('.rail-profile').click();
  const profile = page.getByRole('dialog', { name: 'Profil' });
  await profile.getByRole('tab', { name: 'Stockage' }).click();
  await expect(profile.getByText('700 Ko', { exact: true }).first()).toBeVisible();
  await expect(profile.getByText('utilisés sur 1 Mo')).toBeVisible();
  await expect(profile.getByRole('progressbar', { name: 'Espace utilisé' })).toBeVisible();

  // Making room.
  await profile.getByRole('button', { name: 'Supprimer « tambours.mp3 »' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(profile.getByText('Aucun fichier envoyé.')).toBeVisible();
  await api.upload(folder.id, 'cors.mp3', sound, 'audio/mpeg');

  // The administrator sees what it takes.
  await admin.reload();
  await expect(admin.getByRole('listitem').filter({ hasText: pseudo })).toContainText('700 Ko');

  // On a phone, the tab fits.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'fits a phone').toBe(true);
  await context.close();
  await adminApi.must('DELETE', `/admin/users/${user.id}`);
});
