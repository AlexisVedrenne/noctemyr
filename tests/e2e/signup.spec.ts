// Open registration: turned on in the administration, asked from a campaign invitation, the mail, the account, the campaign.
// The API must send its mails to port 2525 (tests/CLAUDE.md).
import { test, expect } from './fixtures/test';
import { unique } from './fixtures/data';
import { Api } from './fixtures/api';
import { FRONT, LOCALE, PASSWORD, VIEWPORT } from './fixtures/env';
import { Mailbox } from '../shared/mailbox.mjs';

const mailbox = new Mailbox();
test.beforeAll(() => mailbox.open());
test.afterAll(async ({ accounts }) => {
  mailbox.close();
  await new Api(accounts.admin.token).must('PUT', '/admin/settings', { openRegistration: false });
});

test('closed: no sign-up link, the page says accounts come by invitation', async ({ browser, accounts, pageErrors }) => {
  await new Api(accounts.admin.token).must('PUT', '/admin/settings', { openRegistration: false });
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`closed: ${e.message}`));
  await page.goto('/#/');
  await expect(page.getByText("L'inscription se fait sur invitation de votre MJ.")).toBeVisible();
  await expect(page.getByRole('link', { name: 'Créer un compte' })).toHaveCount(0);
  await page.goto('/#/signup');
  await expect(page.getByText("L'inscription se fait sur invitation. Demandez un lien")).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await context.close();
});

test('open: from a campaign invitation to the campaign, through the mail', async ({ browser, admin, data, gmApi, pageErrors }) => {
  // The super-admin turns it on.
  await admin.goto('/#/admin');
  const toggle = admin.getByRole('switch', { name: 'Inscription libre' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(admin.getByText('Toute personne avec une adresse mail peut créer un compte.')).toBeVisible();

  // A visitor opens a campaign invitation: sign-in page, then "Créer un compte".
  const camp = await data.campaign({ withPlayer: false });
  const { token } = await gmApi.must<{ token: string }>('POST', `/campaign/${camp.id}/invite`);
  const context = await browser.newContext({ viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`open: ${e.message}`));
  await page.goto(`/#/campaign/join/${encodeURIComponent(token)}`);
  await page.getByRole('link', { name: 'Créer un compte' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Créer un compte' })).toBeVisible();
  await expect(page.getByText('Votre invitation vous attend')).toBeVisible();

  const pseudo = unique('visiteur').replace(/\s+/g, '-');
  const email = `${pseudo}@test.local`;
  const field = page.getByRole('textbox', { name: 'Email *' });
  await field.fill('pas une adresse');
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByText('Adresse email invalide.')).toBeVisible();
  await field.fill(email);
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByRole('status')).toContainText(email);
  await expect.poll(() => mailbox.to(email).length).toBe(1);

  // The link of the mail: the form, without an address to type again.
  const link = Mailbox.signupLink(mailbox.to(email)[0]);
  await page.goto(`/#${link!.split('/#')[1]}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Créer votre compte' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email *' })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Pseudo *' }).fill(pseudo);
  await page.getByRole('textbox', { name: 'Prénom *' }).fill('Nouvelle');
  await page.getByRole('textbox', { name: 'Nom *', exact: true }).fill('Venue');
  await page.getByRole('textbox', { name: 'Mot de passe *' }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();

  // First sign-in: straight back to the invitation.
  await expect(page.getByRole('textbox', { name: 'Identifiant', exact: true })).toHaveValue(pseudo);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('.join-name')).toHaveText(camp.name);
  await expect(page.getByRole('button', { name: 'Rejoindre la campagne' })).toBeVisible();

  // The used link: said, with a way to ask for another.
  await context.clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/#/');
  await page.goto(`/#${link!.split('/#')[1]}`);
  await expect(page.locator('.door-panel').getByRole('alert')).toContainText('invalide ou a expiré');
  await page.getByRole('link', { name: 'Demander un nouveau lien' }).click();
  await expect(page.getByRole('button', { name: 'Recevoir le lien' })).toBeVisible();
  await context.close();
});

test('mail server down or too many requests: said in the form, the address kept', async ({ browser, accounts, pageErrors }) => {
  await new Api(accounts.admin.token).must('PUT', '/admin/settings', { openRegistration: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`errors: ${e.message}`));
  let status = 502;
  await page.route((u) => u.pathname.endsWith('/api/auth/signup'), (r) => (r.request().method() === 'POST'
    ? r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ message: "Le mail n'a pas pu partir." }) }) : r.continue()));
  await page.goto('/#/signup');
  await page.getByRole('textbox', { name: 'Email *' }).fill('visiteur@test.local');
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByRole('alert')).toContainText("Le mail n'a pas pu partir.");
  status = 429;
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByRole('alert')).toContainText('Réessayez dans une heure');
  await expect(page.getByRole('textbox', { name: 'Email *' })).toHaveValue('visiteur@test.local');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'fits a phone').toBe(true);
  await context.close();
});
