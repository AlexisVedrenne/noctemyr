// Shortcut bar with the 5E sheet: weapons, Advantage, criticals shared with the sheet, spells and their slots,
// features with uses, the stat block of an SRD creature.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { apiPath, mapPoint, openGame, openPanel, pinia } from './fixtures/helpers';
import { Api } from './fixtures/api';
import type { Data } from './fixtures/data';

const item = (page: Page, name: string) => page.locator('.qb-item', { hasText: name });
const lastRoll = (page: Page) => pinia<string>(page, "(m => `${m?.diceFormula ?? ''} [${m?.diceLabel ?? ''}]`)(s.chat.messages.at(-1))");
const pin = (api: Api, characterId: string, campaignId: string, keys: Record<string, string>) =>
  api.must('PUT', `/character/${characterId}/quick-actions?campaignId=${campaignId}`, Object.entries(keys).map(([actionKey, label]) => ({ actionKey, label })));

async function select(page: Page, x: number, y: number, tokenId: string) {
  await expect(async () => {
    const p = await mapPoint(page, x, y);
    await page.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(page, 's.token.selected.tokenId')).toBe(tokenId);
  }).toPass({ timeout: 15_000 });
}
/** Aria with this sheet, and what is written on it. */
async function hero(data: Data, gmApi: Api, sheet: Record<string, unknown>) {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  const cast = await data.cast(c);
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { created: true, ...sheet });
  const read = async () => JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}'));
  return { c, cast, read };
}
/** The d20 of the next rolls of the page falls on this face (the server rolls: its answer is rewritten). */
async function d20Falls(page: Page, face: number) {
  await page.unrouteAll();
  await page.route(apiPath('/chat'), async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    expect(body.dto, 'the message written').toBeTruthy();
    if (String(body.dto.diceFormula).startsWith('1d20')) body.dto.diceDetails = `[${face}]`;
    return route.fulfill({ response, json: body });
  });
}

test('weapon: attack and damage from the bar, Shift = Advantage, a critical goes on to the sheet and back', async ({ player, data, gmApi }) => {
  const { c, cast } = await hero(data, gmApi, { classKey: 'fighter', level: 1, abilities: { str: 16 }, weapons: [{ id: 'w1', key: 'longsword' }] });
  await openGame(player, c.id, { tokens: 3 });
  await select(player, 125, 125, cast.ariaToken);
  await player.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();
  const sheet = player.locator('.dnd-sheet').last();
  await sheet.getByRole('tab', { name: 'Combat' }).click();
  for (const key of ['hit', 'one']) {
    await sheet.locator(`[data-shortcut="weapon.w1.${key}"]`).click({ button: 'right' });
    await player.getByText('Ajouter aux raccourcis').click();
    await expect(player.locator('.qb-item kbd')).toHaveCount(key === 'hit' ? 1 : 2);
  }
  const hit = item(player, 'Épée longue · toucher');
  const damage = item(player, 'Épée longue · dégâts');

  const sheetDamage = sheet.locator('[data-shortcut="weapon.w1.one"]');
  await d20Falls(player, 19);
  await hit.dispatchEvent('click');
  await expect.poll(() => lastRoll(player)).toContain('1d20+5 [Épée longue — attaque]');
  await expect(player.locator('.qb-item--busy')).toHaveCount(0);
  await expect(sheetDamage).toContainText('1d8+3');
  // The sheet shows the critical of the bar; its damage ends it for both.
  await d20Falls(player, 20);
  await hit.dispatchEvent('click');
  await expect(sheetDamage).toContainText('2d8+3');
  await sheetDamage.click();
  await expect.poll(() => lastRoll(player)).toContain('2d8+3 [Épée longue — dégâts critiques');
  await damage.dispatchEvent('click');
  await expect.poll(() => lastRoll(player)).toContain('1d8+3 [Épée longue — dégâts (');

  // Advantage: Shift, or the mode of the open sheet; closing the sheet ends the mode.
  await hit.dispatchEvent('click', { shiftKey: true });
  await expect.poll(() => lastRoll(player)).toContain('2d20kh1+5');
  await sheet.getByRole('radio', { name: 'Désavantage' }).click();
  await hit.dispatchEvent('click');
  await expect.poll(() => lastRoll(player)).toContain('2d20kl1+5');
  await player.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await hit.click();
  await expect.poll(() => lastRoll(player)).toMatch(/^1d20\+5/);
  await player.keyboard.press('Shift+Digit1');
  await expect.poll(() => lastRoll(player)).toContain('2d20kh1+5');
});

test('spells: one click spends the lowest slot, greyed when none is left, a new Concentration is announced', async ({ player, data, gmApi, accounts }) => {
  const { c, cast, read } = await hero(data, gmApi, {
    classKey: 'cleric', level: 1, abilities: { wis: 16 }, cantrips: ['sacredFlame'], prepared: ['bless', 'shieldOfFaith'],
    concentration: { key: 'shieldOfFaith', level: 1 },
  });
  await pin(new Api(accounts.player.token), cast.aria.id, c.id, { 'spell.bless': 'Bénédiction', 'spell.sacredFlame': 'Flamme sacrée' });
  await openGame(player, c.id, { tokens: 3 });
  const bless = item(player, 'Bénédiction');
  await expect(bless).toBeEnabled({ timeout: 15_000 });
  await bless.hover();
  await expect(player.getByRole('tooltip')).toContainText('Emplacement de niveau 1 (2 restant(s))');
  await expect(player.getByRole('tooltip')).toContainText('Remplace votre concentration sur Bouclier de la foi.');
  await bless.click();
  await expect.poll(async () => { const s5 = await read(); return `${s5.spellSlotsUsed?.[0]} ${s5.concentration?.key}`; }).toBe('1 bless');
  await expect(bless).toBeEnabled();
  await bless.click();
  await expect.poll(async () => (await read()).spellSlotsUsed?.[0]).toBe(2);
  await expect(bless).toBeDisabled();
  await item(player, 'Flamme sacrée').click();
  await expect.poll(() => lastRoll(player)).toContain('1d8 [Dégâts : Flamme sacrée');
});

test('features: Rage and Second Wind spend their uses; Death Saving Throw only at 0 HP', async ({ player, data, gmApi, accounts }) => {
  const { c, cast, read } = await hero(data, gmApi, { classKey: 'barbarian', level: 1, abilities: { con: 14 } });
  await pin(new Api(accounts.player.token), cast.aria.id, c.id, { 'feature.barbarian.rage': 'Rage', deathSave: 'Mort', 'feature.fighter.secondWind': 'Second souffle' });
  await openGame(player, c.id, { tokens: 3 });
  const rage = item(player, 'Rage');
  await expect(rage).toBeEnabled({ timeout: 15_000 });
  await rage.click();
  await expect.poll(async () => { const s5 = await read(); return `${s5.raging} ${s5.featureUses?.['barbarian.rage']}`; }).toBe('true 1');
  await rage.click();
  await expect.poll(async () => (await read()).raging).toBe(false);

  const death = item(player, 'Jet contre la mort');
  await expect(death).toBeDisabled();
  await expect(item(player, 'Second souffle')).toBeDisabled();
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { pvCurrent: 0 });
  await expect(death).toBeEnabled();
  await death.click();
  await expect.poll(async () => { const s5 = await read(); return s5.deathSuccesses + s5.deathFailures + s5.pvCurrent > 0; }).toBe(true);

  // Another class: the same bar follows the sheet.
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { classKey: 'fighter', pvCurrent: 3 });
  const wind = item(player, 'Second souffle');
  await expect(wind).toBeEnabled();
  await wind.click();
  await expect.poll(async () => (await read()).featureUses?.['fighter.secondWind']).toBe(1);
  await expect(rage).toBeDisabled();
});

test('creature: the GM attacks from the stat block of each token, the breath waits for its Recharge', async ({ gm, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  const cast = await data.cast(c);
  for (const token of [cast.goblin1, cast.goblin2]) await gmApi.must('PUT', `/character/${cast.goblin.id}/sheet?tokenId=${token}`, { monster: 'youngRedDragon' });
  await pin(gmApi, cast.goblin.id, c.id, {
    'creature.youngRedDragon.0.1.hit': 'Griffe', 'creature.youngRedDragon.0.1.damage0': 'Dégâts', 'creature.youngRedDragon.0.2.save0': 'Souffle', 'creature.youngRedDragon.0.2.recharge': 'Recharge',
  });
  await openGame(gm, c.id, { tokens: 3 });
  await select(gm, 325, 125, cast.goblin1);
  const buttons = gm.locator('.qb-item:has(kbd)');
  await expect(buttons).toHaveCount(4);
  const [hit, damage, breath, recharge] = [0, 1, 2, 3].map((i) => buttons.nth(i));
  await expect(hit!).toContainText('toucher');
  await d20Falls(gm, 20);
  await hit!.click();
  await expect.poll(() => lastRoll(gm)).toContain('1d20+10');
  await damage!.click();
  await expect.poll(() => lastRoll(gm)).toContain('4d6+6');

  await expect(recharge!).toBeDisabled();
  await breath!.click();
  await expect.poll(() => lastRoll(gm)).toMatch(/^16d6.*DD 17, moitié si réussi/);
  await expect(recharge!).toBeEnabled();
  // The other token has its own sheet: its breath is still there.
  await select(gm, 425, 125, cast.goblin2);
  await expect(recharge!).toBeDisabled();
});
