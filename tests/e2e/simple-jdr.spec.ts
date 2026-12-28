// D20 Express in a fight: what an attack writes in the chat, takes off the target, and what a player may do.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/test';
import { mapPoint, openGame, openPanel, pinia } from './fixtures/helpers';
import type { Data } from './fixtures/data';
import type { Api } from './fixtures/api';

/** Every die of the page falls at this share of its faces: 0.7 = 15 on a d20, 6 on a d8. */
const loadDice = (page: Page, share: number) => page.evaluate((v) => { Math.random = () => v; }, share);

/** Aria (20 + 2 x 3 HP, heavy axe 1d8 + 3) against two goblins of 20 HP and Defense 10. */
async function fight(data: Data, gmApi: Api, aria: Record<string, unknown> = {}) {
  const c = await data.campaign({ gameSystemKey: 'simple-jdr' });
  const cast = await data.cast(c);
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { force: 3, weapon: 'hache_lourde', ...aria });
  const { id } = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const [tokenId, initiative] of [[cast.ariaToken, 20], [cast.goblin1, 10], [cast.goblin2, 5]] as const) {
    await gmApi.must('POST', `/campaign/${c.id}/combat/${id}/join`, { tokenId, initiative });
  }
  return { c, cast };
}

/** Opens the fight, Aria's sheet, and aims at a goblin. */
async function aim(page: Page, ariaToken: string, goblin: string) {
  await openPanel(page, 'Combat');
  await expect(async () => {
    const p = await mapPoint(page, 125, 125);
    await page.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(page, 's.token.selected.tokenId')).toBe(ariaToken);
  }).toPass({ timeout: 15_000 });
  const sheet = page.locator('.sheet-root').last();
  await expect(sheet).toBeVisible();
  await page.locator('.cr', { hasText: goblin }).locator('.cr-act--target').click({ force: true });
  await expect(sheet.locator('.target-info')).toContainText(goblin);
  return sheet;
}

const hpOf = (page: Page, goblin: string) => page.locator('.cr', { hasText: goblin }).locator('.cr-hp-val');
const lastMessage = (page: Page) => pinia<string>(page, 's.chat.messages.at(-1)?.content ?? ""');

test('attack of the GM: hit, miss, natural 1 and critical, on the targeted goblin only', async ({ gm, data, gmApi }) => {
  const { c, cast } = await fight(data, gmApi);
  await openGame(gm, c.id, { tokens: 3 });
  const sheet = await aim(gm, cast.ariaToken, 'Gobelin 1');
  const attack = sheet.getByRole('button', { name: 'Mêlée' });

  // 15 + 3 = 18 against 10: 6 + 3 damage.
  await loadDice(gm, 0.7);
  await attack.click();
  await expect(hpOf(gm, 'Gobelin 1')).toHaveText('11/20');
  await expect.poll(() => lastMessage(gm)).toMatch(/15\+3 = \*\*18\*\*.*Touché.*6\+3 = \*\*9\*\*.*11\/20 PV/);

  // 3 + 3 = 6: a miss takes nothing off; neither does a natural 1.
  await loadDice(gm, 0.1);
  await attack.click();
  await expect.poll(() => lastMessage(gm)).toMatch(/\*\*6\*\*.*Raté/);
  await loadDice(gm, 0);
  await attack.click();
  await expect.poll(() => lastMessage(gm)).toContain('Échec critique');
  await expect(hpOf(gm, 'Gobelin 1')).toHaveText('11/20');

  // Natural 20: (8 + 3) x 2, more than it has left.
  await loadDice(gm, 0.99);
  await attack.click();
  await expect.poll(() => lastMessage(gm)).toMatch(/CRITIQUE.*\*\*22\*\*.*0\/20 PV.*Inconscient/);
  await expect(hpOf(gm, 'Gobelin 1')).toHaveText('0/20');
  await expect(hpOf(gm, 'Gobelin 2')).toHaveText('20/20');
});

test('Berserker under half of its HP: the rage shows, 2 more damage, on a target and as a plain roll', async ({ gm, data, gmApi }) => {
  const { c, cast } = await fight(data, gmApi, { talent: 'berserker', pvCurrent: 14 });
  await openGame(gm, c.id, { tokens: 3 });
  const sheet = await aim(gm, cast.ariaToken, 'Gobelin 2');

  // 26 HP: half is not enough, one less is; nor does it rage at 0 HP.
  const rage = sheet.getByRole('status').filter({ hasText: 'Rage' });
  const fierce = sheet.getByRole('button', { name: 'Attaque féroce' });
  const less = sheet.getByRole('button', { name: /PV/ }).first();
  await less.click();
  await expect(sheet.locator('.res-current, .res-compact-val').first()).toContainText('13');
  await expect(rage).toHaveCount(0);
  await expect(fierce).not.toContainText('+2');
  await less.click();
  await expect(rage).toContainText('+2 dégâts');
  await expect(fierce).toContainText('+2 dégâts');

  await loadDice(gm, 0.7);
  await sheet.getByRole('button', { name: 'Attaque féroce' }).click();
  await expect(hpOf(gm, 'Gobelin 2')).toHaveText('9/20');
  await expect.poll(() => lastMessage(gm)).toMatch(/6\+5 \(🔥 Rage \+2\) = \*\*11\*\*/);

  // Without a target, the server rolls: 1d8 + 5.
  await gm.locator('.cr', { hasText: 'Gobelin 2' }).locator('.cr-act--target').click({ force: true });
  await expect(sheet.locator('.target-info')).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Attaque féroce' }).click();
  await expect.poll(() => pinia<string>(gm, 'JSON.stringify(s.chat.messages.slice(-2))'), { timeout: 10_000 }).toContain('1d8+5');

  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { pvCurrent: 0 });
  await expect(rage).toHaveCount(0);
});

test('attack of a player: the damage is said, the GM takes it off', async ({ gm, player, data, gmApi }) => {
  const { c, cast } = await fight(data, gmApi);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(gm, 'Combat');
  const sheet = await aim(player, cast.ariaToken, 'Gobelin 1');
  await loadDice(player, 0.7);
  await sheet.getByRole('button', { name: 'Mêlée' }).click();
  await expect.poll(() => lastMessage(gm), { timeout: 10_000 }).toMatch(/Déf\. 10.*Touché.*\*\*9\*\*/);
  expect(await lastMessage(player)).not.toContain('/20 PV');
  await expect(hpOf(gm, 'Gobelin 1')).toHaveText('20/20');

  // Defense hidden by the GM: the message no longer tells it, nor whether it hits.
  await gmApi.must('PUT', `/campaign/${c.id}/settings`, {
    permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true },
    combat: { initiativeMode: 'auto', showHpToPlayers: true, showDefenseToPlayers: false }, gameplay: { tokenSnapEnabled: true },
  });
  await expect(sheet.locator('.target-def-chip')).toContainText('?');
  await sheet.getByRole('button', { name: 'Mêlée' }).click();
  await expect.poll(() => lastMessage(gm), { timeout: 10_000 }).toMatch(/^((?!Déf\.|Touché).)*\*\*9\*\*$/);
});

test('energy: spent and kept, with or without a talent', async ({ player, data, gmApi }) => {
  const { c, cast } = await fight(data, gmApi, { techniques: ['cri_de_guerre', null, null] });
  await openGame(player, c.id, { tokens: 3 });
  const sheet = await aim(player, cast.ariaToken, 'Gobelin 1');
  const energy = async () => {
    const s = JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData)) as { manaCurrent: number; manaMax: number };
    return `${s.manaCurrent}/${s.manaMax}`;
  };
  expect(await energy()).toBe('10/10');
  await sheet.getByRole('button', { name: /Utiliser/ }).click();
  await expect.poll(energy).toBe('9/10');
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { talent: 'berserker' });
  expect(await energy()).toBe('9/10');
});
