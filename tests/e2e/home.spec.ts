// The home page ("Le Seuil"): entry screen, the table on stage and its party,
// the reel, I run / I play, joining by a pasted link, search, the GM's settings
// and the "reduced animations" setting.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import type { Campaign } from './fixtures/data';
import { APP_NAME, FRONT, LOCALE, VIEWPORT, authFile } from './fixtures/env';

let camp: Campaign;
const HERO = 'Héroïne accueil';

test.beforeAll(async ({ data }) => {
  // Created last: the most recently updated table of both accounts, so it is on stage.
  camp = await data.campaign();
  await data.character(camp, HERO, { owner: 'player' });
  await data.character(camp, 'Gobelin accueil');
});

const stageTitle = (page: Page) => page.locator('.stage-title');

test('entry screen: once per session, focus kept on the choices, Escape enters in silence, replay', async ({ browser, pageErrors }) => {
  // Own context: the fixtures mark the entry screen as already seen.
  const context = await browser.newContext({ storageState: authFile('gm'), viewport: VIEWPORT, locale: LOCALE, baseURL: FRONT });
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(`gm: ${e.message}`));
  await page.goto('/#/app/home');

  const threshold = page.getByRole('dialog', { name: APP_NAME });
  await expect(threshold).toBeVisible();
  const withSound = threshold.getByRole('button', { name: 'Franchir le seuil' });
  const silent = threshold.getByRole('button', { name: 'Entrer en silence' });
  await expect(withSound).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(silent).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(withSound).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(threshold).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('noctaris_threshold_seen'))).toBe('1');
  expect(await page.evaluate(() => localStorage.getItem('noctaris_sound_enabled'))).not.toBe('true');

  // Same session: not shown again.
  await page.reload();
  await expect(stageTitle(page)).toBeVisible();
  await expect(page.getByRole('dialog', { name: APP_NAME })).toHaveCount(0);

  // "Revoir le seuil" from the sound panel of the rail.
  await page.locator('.rail .sound-btn').click();
  await page.getByRole('button', { name: 'Revoir le seuil' }).click();
  await expect(page.getByRole('dialog', { name: APP_NAME })).toBeVisible();
  await page.getByRole('button', { name: 'Entrer en silence' }).click();
  await expect(page.getByRole('dialog', { name: APP_NAME })).toHaveCount(0);
  await context.close();
});

test('GM: the latest table on stage with its party, the reel switches table, I run', async ({ gm }) => {
  await gm.goto('/#/app/home');
  await expect(stageTitle(gm)).toHaveAttribute('aria-label', camp.name);
  await expect(gm.locator('.stage .kicker')).toContainText('MJ');
  await expect(gm.getByRole('button', { name: 'Reprendre la partie' })).toBeVisible();

  // The party: the players' characters only (not the goblin).
  const party = gm.locator('.party');
  await expect(party).toContainText(HERO);
  await expect(party).toContainText('Joué par e2e-joueur');
  await expect(party).not.toContainText('Gobelin accueil');

  // The reel: the table on stage is pressed; another one takes the stage.
  const items = gm.locator('.reel-item');
  await expect(items.first()).toHaveAttribute('aria-pressed', 'true');
  const other = items.nth(1);
  const otherName = (await other.locator('b').textContent())?.trim() ?? '';
  await other.click();
  await expect(stageTitle(gm)).toHaveAttribute('aria-label', otherName);
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  await expect(gm.locator('.stage .kicker')).toContainText('Table sélectionnée');

  // Your tables: "I run" is selected and lists the table, with its button.
  await expect(gm.getByRole('tab', { name: /Je mène/ })).toHaveAttribute('aria-selected', 'true');
  await expect(gm.getByRole('link', { name: `Jouer — ${camp.name}` })).toBeVisible();
});

test('player: I play, the GM named, "your character" in the party, joining opens the game', async ({ player }) => {
  await player.goto('/#/app/home');
  await expect(stageTitle(player)).toHaveAttribute('aria-label', camp.name);
  await expect(player.locator('.stage .kicker')).toContainText('MJ : e2e-mj');
  await expect(player.locator('.party')).toContainText('Votre personnage');
  await expect(player.getByRole('button', { name: 'Paramètres de la campagne' })).toHaveCount(0);

  await expect(player.getByRole('tab', { name: /Je joue/ })).toHaveAttribute('aria-selected', 'true');
  await expect(player.locator('.table-row', { hasText: camp.name })).toContainText('MJ : e2e-mj');

  // The main button: the dice, a word, then the game.
  await player.getByRole('button', { name: 'Rejoindre la partie' }).click();
  await expect(player.getByRole('status').filter({ hasText: `Ouverture de « ${camp.name} »` })).toBeVisible();
  await expect(player).toHaveURL(new RegExp(`#/game/${camp.id}$`));
});

test('join a table: a wrong link is refused in the field, a real one opens the invitation', async ({ player, gmApi }) => {
  const { token } = await gmApi.must<{ token: string }>('POST', `/campaign/${camp.id}/invite`);
  await player.goto('/#/app/home');
  const field = player.getByLabel("Lien d'invitation");
  await field.fill('pas un lien');
  await player.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(player.getByRole('alert')).toHaveText(`Ce n'est pas un lien d'invitation ${APP_NAME}.`);
  await expect(player).toHaveURL(/#\/app\/home$/);

  await field.fill(`${FRONT}/#/campaign/join/${token}`);
  await player.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(player).toHaveURL(new RegExp(`#/campaign/join/${token}$`));
  await expect(player.locator('.join-name')).toHaveText(camp.name);
});

test('search: "/" focuses it, a table takes the stage, nothing found is said', async ({ gm }) => {
  await gm.goto('/#/app/home');
  await expect(stageTitle(gm)).toHaveAttribute('aria-label', camp.name);
  await gm.locator('.reel-item').nth(1).click();
  await expect(stageTitle(gm)).not.toHaveAttribute('aria-label', camp.name);

  await gm.keyboard.press('/');
  const search = gm.getByRole('combobox', { name: 'Rechercher une table, un univers, un personnage' });
  await expect(search).toBeFocused();
  await search.fill(camp.name);
  await gm.getByRole('option', { name: new RegExp(camp.name) }).first().click();
  await expect(stageTitle(gm)).toHaveAttribute('aria-label', camp.name);

  await gm.keyboard.press('/');
  await search.fill('zzz introuvable');
  await expect(gm.getByText('Aucun résultat')).toBeVisible();
  await gm.keyboard.press('Escape');
});

test('GM: campaign settings from the stage, Escape closes them', async ({ gm }) => {
  await gm.goto('/#/app/home');
  await expect(stageTitle(gm)).toHaveAttribute('aria-label', camp.name);
  await gm.getByRole('button', { name: 'Paramètres de la campagne' }).click();
  const dialog = gm.locator('.campaign-settings-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(camp.name);
  await gm.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('reduced animations: the profile switch applies at once and is remembered', async ({ gm }) => {
  await gm.goto('/#/app/home');
  await expect(gm.locator('.stage')).not.toHaveClass(/stage--still/);
  await gm.locator('.rail-profile').click();
  const toggle = gm.getByRole('switch', { name: 'Animations réduites' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(gm.locator('html')).toHaveClass(/reduce-motion/);
  await expect(gm.locator('.stage')).toHaveClass(/stage--still/);
  await gm.keyboard.press('Escape');

  await gm.reload();
  await expect(gm.locator('html')).toHaveClass(/reduce-motion/);
  expect(await gm.evaluate(() => localStorage.getItem('noctaris_reduced_motion'))).toBe('true');
});
