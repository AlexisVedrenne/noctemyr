// The doors of the app ("Le Seuil"): sign-in, sign-up, unknown address, joining a campaign.
import { test, expect } from './fixtures/test';
import { Api } from './fixtures/api';
import { APP_NAME, FRONT, LOCALE, PASSWORD, VIEWPORT } from './fixtures/env';

test('sign-in door: refusal said in the panel, password kept out, then the home page without a second entry screen', async ({ browser, accounts, pageErrors }) => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`door: ${e.message}`));
  await page.goto('/#/');

  const name = page.getByRole('heading', { level: 1, name: APP_NAME });
  await expect(name).toBeVisible();
  // The whole name on one line, inside the window, on a computer and on a small phone.
  for (const width of [VIEWPORT.width, 320]) {
    await page.setViewportSize({ width, height: VIEWPORT.height });
    const box = await name.evaluate((el) => {
      const letters = [...el.children].map((c) => c as HTMLElement);
      return { tops: new Set(letters.map((l) => l.offsetTop)).size, left: letters[0]!.getBoundingClientRect().left, right: letters.at(-1)!.getBoundingClientRect().right };
    });
    expect(box.tops, `one line at ${width} px`).toBe(1);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize(VIEWPORT);
  await expect(page.locator('body')).toHaveClass(/seuil/);
  const sound = page.getByRole('button', { name: 'Entrer avec le son' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  // Wrong password: said in the panel, the password is emptied and focused again.
  await page.getByRole('textbox', { name: 'Identifiant', exact: true }).fill(accounts.player.pseudo);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('pas le bon');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toContainText('Identifiant ou mot de passe incorrect.');
  await expect(page.getByRole('textbox', { name: 'Mot de passe', exact: true })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'Mot de passe', exact: true })).toBeFocused();

  // Forgot password: a night dialog, Escape closes it.
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await expect(page.getByText('Entrez votre email pour recevoir un lien de réinitialisation.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Entrez votre email pour recevoir un lien de réinitialisation.')).toHaveCount(0);
  // Closing hands the focus back to the button a moment later: typing before that, Enter would open the dialog again.
  await expect(page.getByRole('button', { name: 'Mot de passe oublié ?' })).toBeFocused();

  // The sign-in was the threshold: the home page does not show it again.
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/app\/home$/);
  await expect(page.locator('.stage-title')).toBeVisible();
  await expect(page.getByRole('dialog', { name: APP_NAME })).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('noctaris_threshold_seen'))).toBe('1');
  await context.close();
});

test('first run: the link of the logs opened in the tab already on the page fills the token in', async ({ browser }) => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  await page.route((u) => u.pathname.endsWith('/auth/bootstrap/status'), (r) => r.fulfill({ json: { needed: true } }));
  await page.goto('/#/setup');
  const token = page.getByLabel('Jeton de premier lancement');
  await expect(token).toHaveValue('');
  await page.goto('/#/setup?token=from-the-logs');
  await expect(token).toHaveValue('from-the-logs');
  await context.close();
});

test('sign-up door: a bad link is said with a way back; a good one opens the form with the password rules', async ({ browser, accounts, pageErrors }) => {
  const { link } = await new Api(accounts.admin.token).must<{ link: string }>('POST', '/auth/invitation', { assignedRole: 'Player', expiresInHours: 1 });
  const token = new URL(link.replace('/#/', '/')).searchParams.get('token') ?? '';
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`sign-up: ${e.message}`));

  await page.goto('/#/register?token=nope');
  await expect(page.getByRole('alert')).toContainText("Ce lien d'invitation est invalide ou a expiré.");
  await expect(page.getByRole('link', { name: 'Retour à la connexion' })).toBeVisible();

  // Base64 token: "+" and "/" must stay encoded in the address (a bare "+" reads as a space).
  await page.goto(`/#/register?token=${encodeURIComponent(token)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Créer votre compte' })).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/seuil/);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: false }).last().fill('court');
  await expect(page.locator('.pwd-rules li.ok')).not.toHaveCount(5);
  await context.close();
});

test('unknown address: the night sky, "Page introuvable", a way back', async ({ browser, pageErrors }) => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`404: ${e.message}`));
  await page.goto('/#/nulle/part');
  await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/seuil/);
  await page.getByRole('link', { name: "Retour à l'accueil" }).click();
  // Signed out, home leads to the sign-in door.
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  await context.close();
});

test('joining a campaign: its scenery behind the invitation, for someone not yet in it', async ({ admin, gmApi, data }) => {
  const camp = await data.campaign();
  await gmApi.must('PUT', `/campaign/${camp.id}/ambiance`, { ambianceKey: 'crypte' });
  const { token } = await gmApi.must<{ token: string }>('POST', `/campaign/${camp.id}/invite`);
  await admin.goto(`/#/campaign/join/${token}`);
  await expect(admin.getByRole('heading', { level: 1, name: 'Rejoindre une campagne' })).toBeVisible();
  await expect(admin.locator('.join-name')).toHaveText(camp.name);
  await expect(admin.locator('.door .amb-scene')).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Rejoindre la campagne' })).toBeVisible();
  await expect(admin.getByRole('link', { name: 'Pas maintenant' })).toBeVisible();
});

test('about page: source code, licences and the SRD notice, from the sign-in page and from the profile', async ({ browser, gm, pageErrors }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`about: ${e.message}`));
  await page.goto('/#/');
  await page.getByRole('link', { name: 'À propos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `À propos de ${APP_NAME}` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Code source' })).toHaveAttribute('href', /^https:\/\/github\.com\/[^/]+\/[^/]+$/);
  await expect(page.getByRole('link', { name: 'Documentation' })).toHaveAttribute('href', /\/fr\/$/);
  await expect(page.getByText('Cette oeuvre inclut du matériel issu du System Reference Document 5.2.1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'no sideways scroll on a phone').toBeLessThanOrEqual(360);
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.locator('input[name=username]')).toBeVisible();
  await context.close();

  // Signed in: from the profile, then back to the home page.
  await gm.goto('/#/campaign');
  await gm.locator('.rail-profile').click();
  await gm.getByRole('link', { name: 'À propos' }).click();
  await expect(gm.getByRole('heading', { level: 1, name: `À propos de ${APP_NAME}` })).toBeVisible();
  await gm.getByRole('link', { name: 'Retour' }).click();
  await expect(gm).toHaveURL(/#\/app\/home$/);
});
