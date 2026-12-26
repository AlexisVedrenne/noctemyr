// What the GM hides is not in the player's browser: hidden pins until they are found, hidden names, their characters' sheets.
import { test, expect } from './fixtures/test';
import { mapPoint, openGame, openPanel, pinia } from './fixtures/helpers';

test('hidden pins: absent from the player\'s page, opened by a click on the spot or by the approach of the token', async ({ player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  const pin = (title: string, posX: number, posY: number, over: Record<string, unknown>) => gmApi.must('POST', '/mappin', {
    mapStageId: c.stageId, posX, posY, type: 'Text', title, content: `<p>Contenu ${title}</p>`, isVisibleToPlayers: false,
    isClickable: false, triggerOnApproach: false, triggerRadius: 0.5, isPickupable: false, ...over,
  });
  await pin('Trappe', 500, 300, { isClickable: true });
  await pin('Embuscade', 200, 100, { triggerOnApproach: true });
  await openGame(player, c.id, { tokens: 3 });
  const known = () => pinia<string>(player, 'JSON.stringify(s.mapPin)');
  expect(await known()).not.toMatch(/Trappe|Embuscade/);
  const viewer = player.locator('.pin-viewer');

  // Clicking the right spot opens it; the wrong one does nothing.
  await expect(async () => {
    const p = await mapPoint(player, 500, 300);
    await player.mouse.click(p.x, p.y);
    await expect(viewer).toContainText('Contenu Trappe', { timeout: 1_500 });
  }).toPass({ timeout: 15_000 });
  await player.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);

  // Two cells to the right: the token reaches the ambush.
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.keyboard.press('ArrowRight');
  await player.keyboard.press('ArrowRight');
  await expect(viewer).toContainText('Contenu Embuscade', { timeout: 10_000 });
  expect(await known()).not.toMatch(/Embuscade/);
});

test('hidden name: "???" in the player\'s fight, the real one for the GM', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await data.updateCharacter(cast.goblin.id, { hideNameForPlayers: true });
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: cast.goblin1 });
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(gm, 'Combat');
  await openPanel(player, 'Combat');
  await expect(gm.locator('.sg-sidebar [role="tabpanel"]')).toContainText('Gobelin');
  await expect(player.locator('.sg-sidebar [role="tabpanel"]')).toContainText('???');
  expect(await pinia<string>(player, 'JSON.stringify([s.token, s.character, s.combat])')).not.toContain('Gobelin');
});

test('sheet of an opponent: the player sees its HP, its Defense and the boss bar follow, without the sheet', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await data.updateCharacter(cast.goblin.id, { isBoss: true, tokensShareSheet: false });
  const sheet = async (patch: Record<string, unknown>) => JSON.parse((await gmApi.must<{ sheetData: string }>('PUT', `/character/${cast.goblin.id}/sheet?tokenId=${cast.goblin1}`, patch)).sheetData) as { pvMax: number; defense: number };
  const { pvMax, defense } = await sheet({ pvCurrent: 1 });
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const tokenId of [cast.ariaToken, cast.goblin1]) await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId });
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(player, 'Combat');
  const row = player.locator('.cr', { hasText: 'Gobelin 1' });
  const bar = player.locator('.sg-boss-bar');
  await expect(row.locator('.cr-hp-val')).toHaveText(`1/${pvMax}`);
  await expect(bar).toHaveAttribute('aria-valuenow', String(Math.round(100 / pvMax)));

  // The GM edits the sheet: the fight and the bar follow on the player's screen.
  await sheet({ pvCurrent: pvMax });
  await expect(row.locator('.cr-hp-val')).toHaveText(`${pvMax}/${pvMax}`);
  await expect(bar).toHaveAttribute('aria-valuenow', '100');

  // The Defense of the target, until the GM hides it.
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    await expect(player.locator('.target-empty, .target-strip')).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 15_000 });
  await row.locator('.cr-act--target').click({ force: true });
  await expect(player.locator('.target-def')).toContainText(String(defense));
  await gmApi.must('PUT', `/campaign/${c.id}/settings`, {
    permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: false },
    combat: { initiativeMode: 'auto', showHpToPlayers: true, showDefenseToPlayers: false }, gameplay: { tokenSnapEnabled: true },
  });
  await expect(player.locator('.target-def')).toHaveCount(0);
  await expect(player.locator('.target-name')).toContainText('Gobelin 1');

  const sheets = (page: typeof player) => pinia<number>(page, `[...Object.values(s.token.tokensByStage).flat(), ...s.character.currentCharacters]
    .filter((x) => !(x.character ?? x).owner && (x.sheetData || x.character?.sheetData)).length`);
  expect(await sheets(player)).toBe(0);
  expect(await sheets(gm)).toBeGreaterThan(0);
});
