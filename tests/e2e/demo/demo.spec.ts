// Demo instance: a visitor opens a table without an account, sees it from both seats, comes back to it, and leaves.
import { test, expect, type Page } from '@playwright/test';
import { Client } from '../../../docs/demo/seed.mjs';
import { prepareTable } from '../../../docs/demo/table.mjs';
import { API, PASSWORD } from '../fixtures/env';
import { pinia } from '../fixtures/helpers';

test.describe.configure({ mode: 'serial' });
let page: Page;
const errors: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  const guest = new Client(API, 'fr');
  await guest.post('/auth/bootstrap', { token: 'bootstrap', pseudo: 'admin', password: PASSWORD, firstName: 'Ada', lastName: 'Min', email: 'admin@example.org' }).catch(() => {});
  const admin = await guest.login('admin', PASSWORD);
  await prepareTable(admin, 'fr');
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
});
test.afterAll(async () => {
  await page.context().close();
  expect(errors, 'JavaScript errors').toEqual([]);
});

const guide = (p: Page) => p.locator('.seuil-dialog').filter({ has: p.locator('.demo-steps') });
const mapReady = (p: Page) => expect(p.locator('.map-stage')).toBeVisible({ timeout: 30_000 });

test('the sign-in page gives way to the demo; one click opens a table', async () => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1, name: 'Essayer Noctemyr' })).toBeVisible();
  await expect(page.getByText('Elle reste ouverte 3 heures')).toBeVisible();
  await expect(page.getByText('Elle est en 5E (SRD 5.2.1). L\'appli propose 4 autres systèmes de jeu.')).toBeVisible();
  await page.getByRole('button', { name: 'Ouvrir ma table' }).click();
  await mapReady(page);
  await expect(guide(page)).toContainText('Vous êtes le MJ');
  await expect(guide(page).locator('.demo-steps li')).toHaveCount(5);
  // The sample campaign shows one system: the others are named.
  await expect(guide(page).locator('.demo-systems li')).toHaveText(['D20 Express', 'Vestigia', 'Les Cendres', 'Générique', 'Découvrir les systèmes']);
  await page.getByRole('button', { name: "C'est parti" }).click();
  await expect(guide(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Démo, temps restant (3:00|2:59)/ })).toBeVisible();
});

test('the player seat in a second tab, each tab keeps its own after a reload', async () => {
  await page.getByRole('button', { name: /^Démo/ }).click();
  const [player] = await Promise.all([page.waitForEvent('popup'), page.getByText('Voir comme joueur').click()]);
  player.on('pageerror', (e) => errors.push(`player: ${e.message}`));
  await mapReady(player);
  await expect(guide(player)).toContainText('Vous jouez Lyra');
  await expect(guide(player).locator('.demo-steps li')).toHaveCount(5);
  await player.getByRole('button', { name: "C'est parti" }).click();
  const role = (p: Page) => pinia<string>(p, 's.campaign.myRole');
  await expect.poll(() => role(player)).toBe('Player');
  // Lyra's shortcuts are ready: one click rolls.
  await expect(player.locator('.qb-item kbd')).toHaveCount(5);
  await player.locator('.qb-item', { hasText: 'Épée courte · toucher' }).click();
  await expect.poll(() => pinia<string>(player, 's.chat.messages.at(-1)?.diceLabel ?? ""')).toContain('Épée courte');
  await page.reload();
  await mapReady(page);
  await expect.poll(() => role(page)).toBe('Owner');
  await player.reload();
  await mapReady(player);
  await expect.poll(() => role(player)).toBe('Player');
  // Seen once per tab only.
  await expect(guide(player)).toHaveCount(0);

  // What the player writes reaches the GM.
  await player.locator('.sg-sidebar [role=tab]').first().click();
  await player.locator('.sg-sidebar textarea, .sg-sidebar input[type=text]').last().fill('Bonjour du joueur');
  await player.keyboard.press('Enter');
  await expect.poll(() => pinia<string>(page, 'JSON.stringify(s.chat)')).toContain('Bonjour du joueur');
  await player.close();
});

test('leaving keeps the table: back to it from the demo page', async () => {
  await page.getByRole('button', { name: /^Démo/ }).click();
  await page.getByText('Quitter la table').click();
  await page.getByRole('button', { name: 'Revenir à ma table' }).click();
  await mapReady(page);
});

test('no table left: said on the page, in words', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const other = await context.newPage();
  await other.goto('/#/demo');
  await other.getByRole('button', { name: 'Ouvrir ma table' }).click();
  await expect(other.getByRole('alert')).toContainText('La démo est complète');
  expect(await other.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'fits a phone').toBe(true);
  await context.close();
});

test('time up: back to the demo page, which says so', async () => {
  const endIn = (ms: number) => page.evaluate((left) => {
    const raw = localStorage.getItem('noctaris-demo-table')!;
    localStorage.setItem('noctaris-demo-table', raw.replace(/("endsAt":)\d+/, `$1${Date.now() + left}`));
  }, ms);
  const closed = (p: Page) => expect(p.getByText('Votre table est fermée.')).toBeVisible({ timeout: 25_000 });
  const saved = await page.evaluate(() => localStorage.getItem('noctaris-demo-table')!);

  // While playing: both tabs leave together.
  const campaign = new URL(page.url()).hash;
  const player = await page.context().newPage();
  player.on('pageerror', (e) => errors.push(`player: ${e.message}`));
  await player.goto(`/${campaign}?seat=player`);
  await mapReady(player);
  await endIn(12_000);
  await page.reload();
  await mapReady(page);
  await closed(page);
  await closed(player);
  await expect(page.getByText('Votre session a expiré')).toHaveCount(0);
  await player.close();

  // While away: said on the way back.
  await page.evaluate((raw) => localStorage.setItem('noctaris-demo-table', raw), saved);
  await endIn(-1000);
  await page.goto(`/${campaign}`);
  await page.reload();
  await closed(page);
  await expect(page.getByRole('link', { name: 'Et pour jouer avec votre groupe ?' })).toHaveAttribute('href', /\/fr\/#after-the-demo$/);
  await expect(page.getByRole('button', { name: 'Ouvrir ma table' })).toBeVisible();
});

test('the administrator still has a way in', async ({ browser }) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto('/#/?admin');
  await other.getByRole('textbox', { name: 'Identifiant', exact: true }).fill('admin');
  await other.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD);
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other).toHaveURL(/#\/app\/home/);
  await context.close();
});
