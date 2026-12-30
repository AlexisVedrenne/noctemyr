// Tokens out of the player's sight stay on the server (rules and events: tests/integration/sight.mjs). Here, the
// page: a token is there in time when the player walks up to it, and what the screen shows of an unseen one stays.
import { test, expect } from './fixtures/test';
import { openGame, pinia } from './fixtures/helpers';

const GRID = 50;

for (const delay of [0, 100]) {
  test(`arrow key held${delay ? `, ${delay} ms of network` : ''}: the goblin has come before it is in sight`, async ({ player, data }) => {
    const c = await data.campaign({ gridSize: GRID });
    const aria = await data.character(c, 'Aria', { owner: 'player' });
    await data.updateCharacter(aria.id, { visionEnabled: true, visionRangeMeters: 4, visionAngleDeg: 360 });
    await data.token(aria.id, c.stageId, 2 * GRID, 4 * GRID);
    const goblin = await data.character(c, 'Gobelin');
    const token = await data.token(goblin.id, c.stageId, 14 * GRID, 4 * GRID);
    if (delay) await player.route((u) => u.pathname.endsWith('/token'), async (r) => { await new Promise((ok) => setTimeout(ok, delay)); await r.continue(); });

    await openGame(player, c.id, { tokens: 1 });
    expect(await pinia(player, 'Object.values(s.token.tokensByStage).flat().map(t => t.character.name)')).toEqual(['Aria']);
    await expect.poll(() => pinia(player, 's.token.selected.tokenId')).toBeTruthy();

    // Every frame: when the goblin should show (4 cells), and when the page has it.
    await player.evaluate(({ id, reach }) => {
      const w = window as unknown as { seen: { due?: number; got?: number } };
      w.seen = {};
      const store = (document.querySelector('#q-app') as unknown as { __vue_app__: { config: { globalProperties: { $pinia: { state: { value: { token: { tokensByStage: Record<string, { id: string; positionX: number }[]> } } } } } } } }).__vue_app__.config.globalProperties.$pinia.state;
      const look = () => {
        const tokens = Object.values(store.value.token.tokensByStage).flat();
        const own = tokens.find((t) => t.id !== id);
        if (own && own.positionX >= reach && !w.seen.due) w.seen.due = performance.now();
        if (tokens.some((t) => t.id === id) && !w.seen.got) w.seen.got = performance.now();
        if (!w.seen.due || !w.seen.got) requestAnimationFrame(look);
      };
      look();
    }, { id: token, reach: 10 * GRID });
    await player.keyboard.down('ArrowRight');
    await player.waitForFunction(() => { const s = (window as unknown as { seen: { due?: number; got?: number } }).seen; return !!s.due && !!s.got; }, null, { timeout: 10_000 });
    await player.keyboard.up('ArrowRight');
    const late = await player.evaluate(() => { const s = (window as unknown as { seen: { due: number; got: number } }).seen; return s.got - s.due; });
    test.info().annotations.push({ type: 'late', description: `${late.toFixed(0)} ms` });
    console.log(`goblin received ${late.toFixed(0)} ms after it is due (network ${delay} ms)`);
    expect(late, 'late by less than an animation').toBeLessThan(150);
  });
}

test('a boss out of sight keeps its bar, without its place nor its HP', async ({ player, data, gmApi }) => {
  const c = await data.campaign({ gridSize: GRID });
  await gmApi.must('PUT', `/campaign/${c.id}/settings`, {
    permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true },
    combat: { showHpToPlayers: false },
  });
  const aria = await data.character(c, 'Aria', { owner: 'player' });
  await data.updateCharacter(aria.id, { visionEnabled: true, visionRangeMeters: 4, visionAngleDeg: 360 });
  await data.token(aria.id, c.stageId, 2 * GRID, 4 * GRID);
  const ogre = await data.character(c, 'Ogre');
  await data.updateCharacter(ogre.id, { isBoss: true, tokensShareSheet: false });
  const token = await data.token(ogre.id, c.stageId, 14 * GRID, 4 * GRID);
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, { mapStageId: c.stageId });
  await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: token, initiative: 10 });

  await openGame(player, c.id, { tokens: 1 });
  await expect(player.locator('.sg-boss-name')).toHaveText(/Ogre/);
  const bar = player.locator('.sg-boss-bar');
  await expect(bar).toHaveAttribute('aria-valuenow', '100');
  await gmApi.must('PUT', `/character/${ogre.id}/sheet?tokenId=${token}`, { pvCurrent: 10 });
  await expect(bar).toHaveAttribute('aria-valuenow', '50', { timeout: 10_000 });
  expect(await pinia(player, 'Object.values(s.token.tokensByStage).flat().length')).toBe(1);
  // The HP themselves stay hidden.
  expect(await pinia(player, `s.combat.session.participants.find(p => p.tokenId === ${JSON.stringify(token)}).maxHp`)).toBe(0);
});

test('walking past pillars: a token seen again at once never blinks, one that moves away meanwhile is not kept', async ({ player, data, gmApi }) => {
  const c = await data.campaign({ gridSize: GRID });
  const aria = await data.character(c, 'Aria', { owner: 'player' });
  await data.updateCharacter(aria.id, { visionEnabled: true, visionRangeMeters: 12, visionAngleDeg: 360 });
  await data.token(aria.id, c.stageId, 2 * GRID, 4 * GRID);
  const goblin = await data.character(c, 'Gobelin');
  const token = await data.token(goblin.id, c.stageId, 8 * GRID, 8 * GRID);
  // Pillars between the two: along the way, the goblin is hidden for a step, then seen again.
  const pillars = [3, 5, 7, 9, 11].map((x) => ({ x1: x * GRID, y1: 6.5 * GRID, x2: (x + 0.8) * GRID, y2: 6.5 * GRID }));
  for (const p of pillars) await gmApi.must('POST', `/map/stage/${c.stageId}/walls`, { ...p, type: 'solid', isDoorOpen: false, isDoorLocked: false });
  await player.route((u) => u.pathname.endsWith('/token'), async (r) => { await new Promise((ok) => setTimeout(ok, 120)); await r.continue(); });
  await openGame(player, c.id, { tokens: 1 });
  await expect.poll(() => pinia(player, 's.token.selected.tokenId')).toBeTruthy();

  // Every frame, from where the page shows Aria: is the goblin in plain sight, and does the page have it?
  await player.evaluate(({ id, walls, half }) => {
    const w = window as unknown as { blink: { frames: number; missing: number; hidden: number; stop?: boolean } };
    w.blink = { frames: 0, missing: 0, hidden: 0 };
    const store = (document.querySelector('#q-app') as unknown as { __vue_app__: { config: { globalProperties: { $pinia: { state: { value: { token: { tokensByStage: Record<string, { id: string; positionX: number; positionY: number }[]> } } } } } } } }).__vue_app__.config.globalProperties.$pinia.state;
    const [gx, gy] = [8 * half * 2 + half, 8 * half * 2 + half];
    let met = false;
    const look = () => {
      const tokens = Object.values(store.value.token.tokensByStage).flat();
      const own = tokens.find((t) => t.id !== id)!;
      const here = tokens.some((t) => t.id === id);
      met ||= here;
      const [x, y] = [own.positionX + half, own.positionY + half];
      const clear = !walls.some((p) => { const at = x + ((gx - x) * (p.y1 - y)) / (gy - y); return at > p.x1 - 3 && at < p.x2 + 3; });
      w.blink.frames++;
      if (!clear) w.blink.hidden++;
      // The very first time, it takes the time of the network to come.
      else if (met && !here) w.blink.missing++;
      if (!w.blink.stop) requestAnimationFrame(look);
    };
    look();
  }, { id: token, walls: pillars, half: GRID / 2 });
  for (const key of ['ArrowRight', 'ArrowLeft']) {
    await player.keyboard.down(key);
    await player.waitForTimeout(2000);
    await player.keyboard.up(key);
  }
  const blink = await player.evaluate(() => { const b = (window as unknown as { blink: { frames: number; missing: number; hidden: number; stop?: boolean } }).blink; b.stop = true; return b; });
  console.log('blink', JSON.stringify(blink));
  expect(blink.hidden, 'the pillars do hide it on the way').toBeGreaterThan(10);
  expect(blink.missing, 'frames without a token in plain sight').toBe(0);
});
