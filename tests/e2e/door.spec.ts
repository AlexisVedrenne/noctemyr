// The doors of the app ("Le Seuil"): sign-in. Real form, no stored session.
import { test, expect } from './fixtures/test';
import { FRONT, LOCALE, PASSWORD, VIEWPORT } from './fixtures/env';

test('sign-in door: refusal said in the panel, password kept out, then the home page without a second entry screen', async ({ browser, accounts, pageErrors }) => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`door: ${e.message}`));
  await page.goto('/#/');

  await expect(page.getByRole('heading', { level: 1, name: 'Noctaris' })).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/seuil/);
  const sound = page.getByRole('button', { name: 'Entrer avec le son' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  // Wrong password: said in the panel, the password is emptied and focused again.
  await page.getByRole('textbox', { name: 'Identifiant', exact: true }).fill(accounts.player.pseudo);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('pas le bon');
  await page.getByRole('button', { name: 'Franchir le seuil' }).click();
  await expect(page.getByRole('alert')).toContainText('Identifiant ou mot de passe incorrect.');
  await expect(page.getByRole('textbox', { name: 'Mot de passe', exact: true })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'Mot de passe', exact: true })).toBeFocused();

  // Forgot password: a night dialog, Escape closes it.
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await expect(page.getByText('Entrez votre email pour recevoir un lien de réinitialisation.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Entrez votre email pour recevoir un lien de réinitialisation.')).toHaveCount(0);

  // The sign-in was the threshold: the home page does not show it again.
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await expect(page.locator('.stage-title')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Noctaris' })).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('noctaris_threshold_seen'))).toBe('1');
  await context.close();
});
