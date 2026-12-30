// The game, GM and player at the same table: the short safety net of what would break a session
// (opening, the players' level, moves, chat and dice, combat, light-limited visibility, torch and boss, no freeze,
// roofs, clouds, day / night, light animations, notes, pings, live cursors, push-to-talk).
import { test, expect } from './fixtures/test';
import { openGame, openPanel, pinia, mapPoint, actorRow, characterOf } from './fixtures/helpers';
import { unique } from './fixtures/data';

type Tok = { id: string; positionX: number; positionY: number; character?: { id: string } } & Record<string, unknown>;

/** A token of the page's store, by id (null when the page does not have it). */
const tokenOf = (page: import('@playwright/test').Page, id: string) =>
  pinia<Tok | null>(page, `Object.values(s.token.tokensByStage).flat().find(t => t.id === ${JSON.stringify(id)}) ?? null`);

test('GM and player open the game: each their own rail, both connected', async ({ gm, player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });

  await expect(gm.locator('.sg-sidebar [role="tab"][aria-label="Acteurs"]')).toHaveCount(1);
  // The actors and pins panels are the GM's: the player's rail has chat, combat, journal, music.
  await expect(player.locator('.sg-sidebar [role="tab"][aria-label="Acteurs"]')).toHaveCount(0);
  await expect(player.locator('.sg-sidebar [role="tab"][aria-label="Chat"]')).toHaveCount(1);
  // The party panel: nobody shown offline once both pages are in.
  await expect(gm.locator('.member--off')).toHaveCount(0, { timeout: 15_000 });
  await expect(player.locator('.member--off')).toHaveCount(0, { timeout: 15_000 });
});

test("a token left on an old map does not pull the player away from the players' level", async ({ player, data, gmApi }) => {
  const c = await data.campaign();
  const aria = await data.character(c, 'Aria', { owner: 'player' });
  await data.token(aria.id, c.stageId, 100, 100);
  // The GM moves the table to another map afterwards (activating it does not move tokens).
  await gmApi.must('POST', '/map', { name: unique('Ailleurs'), description: 'e2e', gridSize: 50, showGrid: true, campaign: { id: c.id } });
  const maps = await gmApi.must<{ id: string; stages: { id: string }[] }[]>('GET', `/map/${c.id}/all`);
  const other = maps.find((m) => m.id !== c.mapId)!;
  await gmApi.must('POST', `/map/stage/${other.stages[0]!.id}/activate`);

  await openGame(player, c.id);
  await expect.poll(() => pinia<string | null>(player, 's.map.currentMapId')).toBe(other.id);
  expect(await pinia<string | null>(player, 's.map.activatedStageId')).toBe(other.stages[0]!.id);
});

test('a token moved by the player is seen by the GM', async ({ gm, player, data }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });

  // Aria: top-left (100, 100), one 50 px cell.
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.keyboard.press('ArrowRight');

  await expect.poll(async () => (await tokenOf(gm, cast.ariaToken))?.positionX, { timeout: 15_000 }).toBe(150);
});

test('chat: a message and a dice roll of the player reach the GM', async ({ gm, player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await openPanel(gm, 'Chat');
  await openPanel(player, 'Chat');

  const say = async (text: string) => {
    await player.locator('.chat-input textarea').fill(text);
    await player.locator('.chat-input textarea').press('Enter');
  };
  const hello = unique('Bonsoir la table');
  await say(hello);
  await expect(gm.locator('.chat-msgs')).toContainText(hello);
  await say('/r 1d20');
  await expect(gm.locator('.chat-msgs')).toContainText('1d20');
});

test('combat: the turn mark shows for the GM; a torch seen only at 1 cell stays hidden from afar', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const aria = await data.character(c, 'Aria', { owner: 'player' });
  // Aria sees the whole level: only the torch's own limit can hide the bearer.
  await data.updateCharacter(aria.id, { visionEnabled: true, visionRangeMeters: 40 });
  await data.token(aria.id, c.stageId, 100, 100);
  const bearer = await data.character(c, 'Porteur');
  await data.updateCharacter(bearer.id, { lightEnabled: true, lightRangeMeters: 3, lightColorHex: '#ffaa44', lightIntensity: 1, lightVisibilityRange: 1 });
  const bearerToken = await data.token(bearer.id, c.stageId, 1200, 700);
  // A fight with the bearer alone: its turn, its mark.
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: bearerToken, initiative: 10 });

  await openGame(gm, c.id, { tokens: 2 });
  await openGame(player, c.id, { tokens: 1 });
  expect(await pinia(player, 'Object.values(s.token.tokensByStage).flat().length'), 'the bearer stays on the server').toBe(1);
  await expect(gm.locator('.cbo-ring')).toHaveCount(1);
  await expect(player.locator('.cbo-ring'), 'bearer 20 cells away: hidden').toHaveCount(0);

  // The GM brings the bearer next to Aria: now seen.
  const tokens = await gmApi.must<Tok[]>('GET', `/token/all/stage/${c.stageId}`);
  const t = tokens.find((k) => k.id === bearerToken)!;
  await gmApi.must('PUT', '/token', { ...t, positionX: 150, positionY: 100 });
  await expect(player.locator('.cbo-ring'), 'bearer next to Aria: seen').toHaveCount(1, { timeout: 15_000 });

  // Next turn (a single fighter): round 2 on both sides.
  await openPanel(gm, 'Combat');
  await openPanel(player, 'Combat');
  await gm.locator('.cp-head .cp-gold').click();
  await expect(gm.locator('.cp-round b')).toHaveText('2');
  await expect(player.locator('.cp-round b')).toHaveText('2');
});

test('torch and boss: the player lights up from the token bar and with L; a boss bar shows only once its token is in the combat', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await data.updateCharacter(cast.aria.id, { lightEnabled: false, lightRangeMeters: 3, lightColorHex: '#ffaa44', lightIntensity: 1 });
  await data.updateCharacter(cast.goblin.id, { isBoss: true });
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  const gmLit = async () => ((await tokenOf(gm, cast.ariaToken))?.character as { lightEnabled?: boolean } | undefined)?.lightEnabled;

  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar button[aria-label="Allumer la lumière"]').click();
  await expect(player.locator('.sg-tokenbar button[aria-label="Éteindre la lumière"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(gmLit, { timeout: 15_000 }).toBe(true);
  await player.keyboard.press('l');
  await expect.poll(gmLit, { timeout: 15_000 }).toBe(false);

  // The goblin is a boss, but no combat yet: no bar. Goblin 1 joins a fight: its bar only.
  await expect(player.locator('.sg-boss')).toHaveCount(0);
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  await gmApi.must('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: cast.goblin1, initiative: 10 });
  await expect(player.locator('.sg-boss')).toHaveCount(1, { timeout: 15_000 });
  await expect(player.locator('.sg-boss-name')).toContainText('Gobelin 1');
  await expect(player.locator('.sg-boss-bar')).toHaveCount(1);
  await expect(gm.locator('.sg-boss')).toHaveCount(1);
});

test('GM: selecting and deselecting tokens does not freeze the page after a long exploration', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  const stage = (await gmApi.must<{ id: string; stages: Record<string, unknown>[] }[]>('GET', `/map/${c.id}/all`))[0]!.stages[0]!;
  await gmApi.must('PUT', '/map/stage/save/config', { ...stage, fogEnabled: true, fogExplorationEnabled: true });
  // Walls to clip the explored areas against (what made each re-bake expensive).
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    const x = Math.round(rnd() * 1400), y = Math.round(rnd() * 900);
    await gmApi.must('POST', `/map/stage/${c.stageId}/walls`, {
      mapStageId: c.stageId, x1: x, y1: y, x2: x + Math.round(rnd() * 160 - 80), y2: y + Math.round(rnd() * 160 - 80),
      type: 'solid', isDoorOpen: false, isDoorLocked: false,
    });
  }
  const cast = await data.cast(c);
  // A long session: 1 500 circles for each of two characters, like the client saves them.
  for (const characterId of [cast.aria.id, cast.goblin.id]) {
    let x = 700, y = 500, a = rnd() * 6.28;
    const circles = Array.from({ length: 1500 }, (_, i) => {
      a += (rnd() - 0.5) * 0.6; x = Math.min(1400, Math.max(100, x + Math.cos(a) * 30)); y = Math.min(900, Math.max(100, y + Math.sin(a) * 30));
      return { centerX: x, centerY: y, radius: 300, startRadians: -Math.PI, endRadians: Math.PI, orderIndex: i };
    });
    await gmApi.must('POST', '/exploration-history/save', { characterId, mapStageId: c.stageId, explorationCircles: circles });
  }

  await openGame(gm, c.id, { tokens: 3 });
  await gm.waitForTimeout(3_000); // exploration loaded, polygons warmed in the background
  const { worst: longest, worstDeselect, steps } = await gm.evaluate(async ({ stageId, ids }) => {
    const store = (document.querySelector('#q-app') as unknown as { __vue_app__: { config: { globalProperties: { $pinia: { _s: Map<string, { select(s: string, t: string): void; deselect(): void }> } } } } })
      .__vue_app__.config.globalProperties.$pinia._s.get('token')!;
    let times: number[] = [];
    const steps: string[] = [];
    const obs = new PerformanceObserver((l) => l.getEntries().forEach((e) => times.push(e.duration)));
    obs.observe({ type: 'longtask' });
    let worst = 0;
    let worstDeselect = 0;
    for (const id of [...ids, null, ids[0], null, ids[1], null]) {
      times = [];
      if (id) store.select(stageId, id); else store.deselect();
      await new Promise((r) => setTimeout(r, 400));
      const m = Math.max(0, ...times);
      steps.push(`${id ? id.slice(-4) : 'none'}:${Math.round(m)}`);
      worst = Math.max(worst, m);
      if (!id) worstDeselect = Math.max(worstDeselect, m);
    }
    obs.disconnect();
    return { worst, worstDeselect, steps: steps.join(' ') };
  }, { stageId: c.stageId, ids: [cast.ariaToken, cast.goblin1] });
  // Before the fix, a click in the void (fog hidden for the GM) re-baked every circle of every
  // character with raycasting: seconds. Now nothing. A selection redraws the explored area:
  // ~50 ms on a GPU, a few hundred ms in CI's software rendering.
  expect(worstDeselect, `deselect: ${Math.round(worstDeselect)} ms (${steps})`).toBeLessThan(200);
  expect(longest, `longest blocking task: ${Math.round(longest)} ms (${steps})`).toBeLessThan(1_500);
});

test('prepare and back, several times: a single map stays on screen, the ruler keeps its cursor', async ({ gm, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  // The key of the map clashed with the one of a v-if: each round stacked one more map.
  for (let i = 0; i < 2; i++) {
    await gm.getByRole('button', { name: 'Préparer' }).click();
    await expect(gm.locator('.spawn-point-marker')).toBeVisible();
    await gm.getByRole('button', { name: 'Jouer' }).click();
    await expect(gm.locator('.spawn-point-marker')).toHaveCount(0);
    await expect(gm.locator('.pixi-stage-root')).toHaveCount(1);
  }

  // Ruler on: the mouse leaves the map for the tool dock and comes back.
  const ruler = gm.getByRole('button', { name: 'Règle', exact: true });
  await ruler.click();
  const p = await mapPoint(gm, 700, 500);
  await gm.mouse.move(p.x, p.y);
  await ruler.hover();
  await gm.mouse.move(p.x, p.y);
  await expect(gm.locator('.map-stage')).toHaveCSS('cursor', 'crosshair');
});

test('targeting: a player aims from the Combat panel, the sheet names the target; a second click drops it', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const token of [cast.ariaToken, cast.goblin1]) await gmApi.call('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: token });
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openPanel(player, 'Combat');
  const row = player.locator('li.cr', { hasText: 'Gobelin' });
  // Shown without pointing at the row: a tester never found it on hover.
  await expect(row.locator('.cr-act--target')).toHaveCSS('opacity', '1');
  await row.getByRole('button', { name: /^Cibler Gobelin/ }).click();
  await expect(row).toHaveClass(/cr--target/);

  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar').getByRole('button', { name: /^Fiche$/ }).click();
  await expect(player.locator('.target-strip .target-name')).toContainText('Gobelin');

  await row.getByRole('button', { name: /^Ne plus cibler Gobelin/ }).click();
  await expect(player.locator('.target-strip')).toHaveCount(0);
});

test('roofs: a double-click in a closed room covers it; an open one says so and shows where', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  await data.cast(c);
  const wall = (x1: number, y1: number, x2: number, y2: number, type = 'solid') =>
    gmApi.must<{ id: string }>('POST', `/map/stage/${c.stageId}/walls`, { x1, y1, x2, y2, type, isDoorOpen: type === 'door', isDoorLocked: false });
  // Two rooms side by side, off the grid: the left one has an open door, the right one a hole of a cell and a half.
  await wall(310, 210, 780, 210);
  await wall(310, 210, 310, 460);
  await wall(310, 460, 400, 460);
  await wall(400, 460, 450, 460, 'door');
  await wall(450, 460, 780, 460);
  await wall(560, 210, 560, 460);
  await wall(780, 210, 780, 300);
  const last = await wall(780, 375, 780, 460);
  await openGame(gm, c.id);
  const R = `/map/stage/${c.stageId}/roofs`;
  const roofs = () => gmApi.must<{ points: { x: number; y: number }[] }[]>('GET', R);
  const corners = (i: number) => async () => (await roofs())[i]?.points.map((p) => `${p.x},${p.y}`).sort();
  const twice = async (x: number, y: number) => { const p = await mapPoint(gm, x, y); await gm.mouse.dblclick(p.x, p.y); };

  await gm.getByRole('button', { name: 'Préparer' }).click();
  await gm.getByRole('button', { name: 'Toits' }).click();
  await twice(430, 340);
  await expect.poll(corners(0)).toEqual(['310,210', '310,460', '560,210', '560,460']);
  await expect(gm.locator('.roof-svg polygon.roof--on')).toHaveCount(1);
  // Again in the same room: the roof is there already.
  await twice(430, 340);

  // The room next door, right after: open on its right side.
  await twice(660, 340);
  await expect(gm.locator('.q-notification', { hasText: 'Pas de pièce fermée ici' })).toBeVisible();
  await expect(gm.locator('.roof-open-end')).toHaveCount(2);
  await expect(gm.locator('.roof-draft-line'), 'no corner left behind').toHaveCount(0);
  await expect(gm.locator('.roof-open-end'), 'they go out by themselves').toHaveCount(0, { timeout: 10_000 });
  expect(await roofs()).toHaveLength(1);

  // The hole closed: one double-click, the two roofs share their wall.
  await gmApi.must('DELETE', `/map/stage/${c.stageId}/walls/${last.id}`);
  await wall(780, 300, 780, 460, 'window');
  await expect.poll(() => pinia<number>(gm, `s.wall.wallsByStage[${JSON.stringify(c.stageId)}].length`)).toBe(8);
  await twice(660, 340);
  await expect.poll(corners(1)).toEqual(['560,210', '560,460', '780,210', '780,460']);

  // Corner by corner still works, double-click to close.
  await gm.keyboard.press('Escape');
  for (const [x, y] of [[900, 200], [1000, 200]] as const) { const p = await mapPoint(gm, x, y); await gm.mouse.click(p.x, p.y); await gm.waitForTimeout(600); }
  await twice(1000, 300);
  await expect.poll(corners(2)).toEqual(['1000,200', '1000,300', '900,200']);
});

test('roofs: the GM drags a rectangle in "prepare", the player gets it live; Delete removes it', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id);
  await openGame(player, c.id);
  const R = `/map/stage/${c.stageId}/roofs`;
  const playerRoofs = () => pinia<number>(player, `(s.roof.roofsByStage[${JSON.stringify(c.stageId)}] ?? []).length`);

  await gm.getByRole('button', { name: 'Préparer' }).click();
  await gm.getByRole('button', { name: 'Toits' }).click();
  await expect(gm.locator('.mode-banner', { hasText: 'Toits' })).toBeVisible();
  // A drag on the map: a rectangle snapped to the grid (cells of 50 px).
  const a = await mapPoint(gm, 502, 298);
  const b = await mapPoint(gm, 698, 452);
  await gm.mouse.move(a.x, a.y);
  await gm.mouse.down();
  await gm.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await gm.mouse.move(b.x, b.y, { steps: 4 });
  await gm.mouse.up();
  await expect.poll(async () => (await gmApi.must<{ points: { x: number; y: number }[] }[]>('GET', R)).length).toBe(1);
  const [roof] = await gmApi.must<{ points: { x: number; y: number }[] }[]>('GET', R);
  expect(roof!.points).toEqual([{ x: 500, y: 300 }, { x: 700, y: 300 }, { x: 700, y: 450 }, { x: 500, y: 450 }]);
  await expect(gm.locator('.roof-svg polygon')).toHaveCount(1);
  await expect.poll(playerRoofs).toBe(1);
  // The player never sees the outline (GM in "prepare" only).
  await expect(player.locator('.roof-svg')).toHaveCount(0);

  // Double-click on the top edge: a new corner there; then on that corner: removed again.
  const points = async () => (await gmApi.must<{ points: { x: number; y: number }[] }[]>('GET', R))[0]!.points;
  const top = await mapPoint(gm, 600, 300);
  await gm.mouse.dblclick(top.x, top.y);
  await expect.poll(async () => (await points()).length).toBe(5);
  expect((await points())[1]).toEqual({ x: 600, y: 300 });
  await expect(gm.locator('.roof-svg circle.roof-handle')).toHaveCount(5);
  await gm.mouse.dblclick(top.x, top.y);
  await expect.poll(async () => (await points()).length).toBe(4);
  await expect.poll(async () => (await points())[1]).toEqual({ x: 700, y: 300 });

  // Selected after drawing: Delete removes it (with an "Undo").
  await gm.keyboard.press('Delete');
  await expect.poll(async () => (await gmApi.must<unknown[]>('GET', R)).length).toBe(0);
  await expect(gm.locator('.q-notification', { hasText: 'Toit supprimé' })).toBeVisible();
  await expect.poll(playerRoofs).toBe(0);
  // Escape leaves the tool.
  await gm.keyboard.press('Escape');
  await expect(gm.locator('.mode-banner', { hasText: 'Toits' })).toHaveCount(0);
});

test('clouds: the GM sets them in the weather pop-over, the player gets them live', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  await openGame(gm, c.id);
  await openGame(player, c.id);
  const stageClouds = async () => {
    const maps = await gmApi.must<{ stages: { id: string; cloudDensity: number; cloudSpeed: number }[] }[]>('GET', `/map/${c.id}/all`);
    return maps.flatMap((m) => m.stages).find((s) => s.id === c.stageId)!;
  };
  const playerDensity = () => pinia<number>(player, `s.map.maps.flatMap(m => m.stages ?? []).find(st => st.id === ${JSON.stringify(c.stageId)})?.cloudDensity ?? 0`);

  await gm.getByRole('button', { name: 'Heure et météo' }).click();
  const density = gm.getByRole('slider', { name: 'Densité' });
  await expect(density).toBeVisible();
  // No clouds yet: no speed slider.
  await expect(gm.getByRole('slider', { name: 'Vitesse' })).toHaveCount(0);
  await density.focus();
  for (let i = 0; i < 4; i++) await gm.keyboard.press('ArrowRight');
  await expect(gm.getByRole('slider', { name: 'Vitesse' })).toBeVisible();
  await expect.poll(async () => (await stageClouds()).cloudDensity).toBeCloseTo(0.2, 5);
  await expect.poll(playerDensity).toBeCloseTo(0.2, 5);
  // The wind compass shows for clouds even in clear weather.
  await expect(gm.getByRole('button', { name: "Vent vers l'est" })).toBeVisible();
});

test('day / night: an hour set by the GM reaches the player, map and clock of the bar', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const stage = async () => (await gmApi.must<{ stages: Record<string, unknown>[] }[]>('GET', `/map/${c.id}/all`)).flatMap((m) => m.stages).find((s) => s.id === c.stageId)!;
  await gmApi.must('PUT', '/map/stage/save/config', { ...(await stage()), dayNightEnabled: true, timeOfDay: 12 });
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await expect(player.getByRole('button', { name: 'Heure et météo' })).toContainText('12h00');
  // Before: the player's map changed but the clock of the bar kept the old hour. Sent again until it
  // arrives: the player may still be joining the level's realtime group right after opening the page.
  await expect(async () => {
    await gmApi.must('PUT', `/map/stage/${c.stageId}/time`, { timeOfDay: 21 });
    await expect(player.getByRole('button', { name: 'Heure et météo' })).toContainText('21h00', { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
});

test('stairs: with day / night and weather synced on the map, an hour change keeps every level\'s stairs; the player takes them, still sees them, and finds the weather set meanwhile', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  type Stage = { id: string; level: number; portals?: unknown[] } & Record<string, unknown>;
  const maps = async () => gmApi.must<({ id: string; stages: Stage[] } & Record<string, unknown>)[]>('GET', `/map/${c.id}/all`);
  const hall = (await maps())[0]!.stages.find((s) => s.id === c.stageId)!;
  await gmApi.must('PUT', '/map/stage/save/config', { ...hall, dayNightEnabled: true, timeOfDay: 12 });
  await gmApi.must('POST', `/map/stage/${c.mapId}`, { ...hall, id: '00000000-0000-0000-0000-000000000000', level: 1, name: 'Grenier' });
  const attic = (await maps())[0]!.stages.find((s) => s.level === 1)!;
  // Stairs both ways, next to Aria (cell 100,100); each one's return is the other.
  type Portal = { id: string } & Record<string, unknown>;
  const stairs = (from: string, to: string, returnPortalId: string | null = null) => ({
    posX: 175, posY: 125, targetStageId: to, targetX: 100, targetY: 100, label: from === c.stageId ? 'Vers le grenier' : 'Vers le hall', icon: 'mdi-stairs', returnPortalId,
  });
  const up = await gmApi.must<Portal>('POST', `/map/stage/${c.stageId}/portals`, stairs(c.stageId, attic.id));
  const down = await gmApi.must<Portal>('POST', `/map/stage/${attic.id}/portals`, stairs(attic.id, c.stageId, up.id));
  await gmApi.must('PUT', `/map/stage/${c.stageId}/portals/${up.id}`, { ...up, returnPortalId: down.id });
  const map = (await maps())[0]!;
  await gmApi.must('PUT', '/map/save/config', { ...map, syncDayNight: true, syncWeather: true, syncFromStageId: c.stageId });

  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  const portalsOf = (page: typeof gm, level: number) =>
    pinia<number>(page, `s.map.maps.flatMap(m => m.stages).find(st => st.level === ${level})?.portals?.length ?? -1`);

  // An hour change of the hall is copied to the attic: before, the copy came without its stairs.
  await gmApi.must('PUT', `/map/stage/${c.stageId}/time`, { timeOfDay: 20 });
  await expect.poll(() => pinia<number>(gm, 's.map.maps.flatMap(m => m.stages).find(st => st.level === 1)?.timeOfDay ?? -1')).toBe(20);
  expect(await portalsOf(gm, 1)).toBe(1);

  // Snow set in the hall while the player is there: copied to the attic, announced to the attic's
  // group only (the player is not in it yet).
  await gmApi.must('PUT', `/map/stage/${c.stageId}/weather`, { weatherType: 'snow', weatherIntensity: 0.5, windAngle: null });

  // The player takes the stairs with Aria, arrives in the attic and sees the way back.
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.getByRole('button', { name: /Vers le grenier/ }).click();
  await expect(player.getByRole('button', { name: /Vers le hall/ })).toBeVisible({ timeout: 15_000 });
  // The level is read again on arrival: the snow is there (before, the attic kept the weather of the page's opening).
  await expect.poll(() => pinia<string>(player, 's.map.maps.flatMap(m => m.stages).find(st => st.level === 1)?.weatherType ?? ""')).toBe('snow');

  // Another hour change while they are there: the stairs stay (the realtime copy keeps them).
  await expect(async () => {
    await gmApi.must('PUT', `/map/stage/${c.stageId}/time`, { timeOfDay: 8 });
    await expect(player.getByRole('button', { name: 'Heure et météo' })).toContainText('8h00', { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(player.getByRole('button', { name: /Vers le hall/ })).toBeVisible();
  expect(await portalsOf(gm, 0)).toBe(1);
  expect(await portalsOf(gm, 1)).toBe(1);
});

test('lost WebGL context: the map hides at once and a new stage is built (on return to the tab when hidden), never the map without its fog', async ({ player, data, gmApi }) => {
  const c = await data.campaign();
  await data.cast(c);
  type Stage = { id: string } & Record<string, unknown>;
  const st = (await gmApi.must<{ stages: Stage[] }[]>('GET', `/map/${c.id}/all`))[0]!.stages.find((s) => s.id === c.stageId)!;
  await gmApi.must('PUT', '/map/stage/save/config', { ...st, fogEnabled: true, fogUnexploredOpacity: 1, fogExploredOpacity: 1 });
  await openGame(player, c.id, { tokens: 3 });
  const stage = player.locator('.pixi-stage-root');
  await expect(stage.locator('canvas')).toHaveCount(1);
  // Marks the current canvas, then loses its context while the tab is hidden (what a GPU reset or
  // memory pressure on a background tab does). Before: Pixi got the context back without the fog.
  const lose = () => player.evaluate(() => {
    const cv = document.querySelector('.pixi-stage-root canvas') as HTMLCanvasElement;
    cv.dataset.old = '1';
    const gl = (cv.getContext('webgl2') ?? cv.getContext('webgl')) as WebGLRenderingContext;
    gl.getExtension('WEBGL_lose_context')!.loseContext();
  });
  const setVisibility = (state: 'hidden' | 'visible') => player.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

  await setVisibility('hidden');
  await lose();
  await expect(stage).toHaveClass(/pixi-stage--lost/);
  await expect(stage.locator('canvas[data-old]')).toHaveCount(1);
  await setVisibility('visible');
  await expect(player.locator('.pixi-stage-root:not(.pixi-stage--lost) canvas:not([data-old])')).toHaveCount(1);
  await expect(player.locator('canvas[data-old]')).toHaveCount(0);

  // Visible tab: rebuilt at once.
  await lose();
  await expect(player.locator('canvas[data-old]')).toHaveCount(0);
  await expect(player.locator('.pixi-stage-root:not(.pixi-stage--lost) canvas')).toHaveCount(1);
});

test('lights: the GM picks a new animation with its speed in the light dialog, saved for everyone', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const L = `/map/stage/${c.stageId}/lights`;
  const light = await gmApi.must<{ id: string }>('POST', L, {
    mapStageId: c.stageId, positionX: 300, positionY: 300, colorHex: '#ffaa00', rangeMeters: 4, attenuationMeters: 0, intensity: 1, animation: 'none', isActive: true,
  });
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await gm.getByRole('button', { name: 'Préparer' }).click();
  await gm.locator('.light-marker').first().dblclick();
  const dialog = gm.getByRole('dialog');
  // No animation: no speed / strength sliders.
  await expect(dialog.getByRole('slider', { name: 'Vitesse de l’animation' })).toHaveCount(0);
  await dialog.getByRole('radio', { name: 'Ondes' }).click();
  const speed = dialog.getByRole('slider', { name: 'Vitesse de l’animation' });
  await expect(speed).toBeVisible();
  await expect(dialog.locator('.lap-canvas')).toBeVisible();
  await speed.focus();
  for (let i = 0; i < 4; i++) await gm.keyboard.press('ArrowRight');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog).toHaveCount(0);
  const saved = (await gmApi.must<{ id: string; animation: string; animationSpeed: number; colorHex: string }[]>('GET', L)).find((l) => l.id === light.id)!;
  expect(saved.animation).toBe('waves');
  // "Waves" preset: speed 0.4 (+ 4 steps of 0.05) and its colour.
  expect(saved.animationSpeed).toBeCloseTo(0.6, 5);
  expect(saved.colorHex).toBe('#5fd3ff');
  await expect.poll(() => pinia<string | null>(player, `(s.lightSource.lightsByStage?.[${JSON.stringify(c.stageId)}] ?? []).find(l => l.id === ${JSON.stringify(light.id)})?.animation ?? null`)).toBe('waves');
});

test('lights: a colour code is pasted, a preset replaces it and gives it back, then the lights are animated by colour', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const L = `/map/stage/${c.stageId}/lights`;
  const body = { mapStageId: c.stageId, rangeMeters: 4, attenuationMeters: 0, intensity: 1, animation: 'none', isActive: true };
  const a = await gmApi.must<{ id: string }>('POST', L, { ...body, positionX: 200, positionY: 200, colorHex: '#ff8800' });
  await gmApi.must('POST', L, { ...body, positionX: 400, positionY: 200, colorHex: '#ff8800' });
  await gmApi.must('POST', L, { ...body, positionX: 600, positionY: 200, colorHex: '#3355ff' });
  await openGame(gm, c.id);
  await openGame(player, c.id);
  await gm.getByRole('button', { name: 'Préparer' }).click();

  // Colour field: a code typed or pasted without "#" is taken.
  await gm.locator('.light-marker').first().dblclick();
  const dialog = gm.getByRole('dialog');
  const color = dialog.getByRole('textbox', { name: 'Couleur' });
  await color.fill('12ab34');
  await color.blur();
  await expect(color).toHaveValue('#12ab34');
  await dialog.getByRole('radio', { name: 'Torche' }).click();
  await expect(color).toHaveValue('#ff9329');
  await dialog.getByRole('button', { name: "Couleur d'avant" }).click();
  await expect(color).toHaveValue('#12ab34');
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(dialog).toHaveCount(0);

  // Batch: orange group guessed as torch, blue as magic; colours kept.
  await gm.getByRole('button', { name: 'Lumières' }).click();
  await gm.getByRole('button', { name: 'Animer les lumières…' }).click();
  const batch = gm.getByRole('dialog');
  await expect(batch.locator('.lb-group')).toHaveCount(2);
  await batch.getByRole('button', { name: 'Animer 3 lumières' }).click();
  await expect(batch).toHaveCount(0);
  const saved = await gmApi.must<{ id: string; animation: string; colorHex: string }[]>('GET', L);
  expect(saved.map((l) => `${l.colorHex}:${l.animation}`).sort()).toEqual(['#3355ff:magic', '#ff8800:torch', '#ff8800:torch']);
  await expect.poll(() => pinia<string | null>(player, `(s.lightSource.lightsByStage?.[${JSON.stringify(c.stageId)}] ?? []).find(l => l.id === ${JSON.stringify(a.id)})?.animation ?? null`)).toBe('torch');
});

test('notes: the player writes a private note in the Notes tab of the sheet, then shares it from the edit dialog', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign();
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar button[aria-label="Fiche"]').click();
  await player.locator('[role=tab]', { hasText: 'Notes' }).click();
  await player.getByRole('button', { name: 'Nouvelle note' }).click();
  const dialog = player.locator('.note-dialog');
  await dialog.getByLabel('Titre').fill('Le maire ment');
  await dialog.locator('.ProseMirror').fill('Il cache une clé.');
  await dialog.getByRole('button', { name: 'Créer la note' }).click();
  await expect(dialog).toHaveCount(0);
  const note = player.locator('.nt-note', { hasText: 'Le maire ment' });
  await expect(note).toBeVisible();
  await expect(note.locator('.nt-chip')).toContainText('Privée');
  await note.locator('.nt-title-row').click();
  await expect(note.locator('.nt-text')).toContainText('Il cache une clé.');

  const N = `/character/${cast.aria.id}/notes?campaignId=${c.id}`;
  const saved = await gmApi.must<{ id: string; title: string; isShared: boolean }[]>('GET', N);
  expect(saved.map((n) => [n.title, n.isShared])).toEqual([['Le maire ment', false]]);

  // Shared from the edit dialog.
  await note.getByRole('button', { name: 'Modifier' }).click();
  await dialog.getByRole('switch', { name: 'Partagée avec le groupe' }).click();
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(note.locator('.nt-chip')).toContainText('Partagée');
  await expect.poll(async () => (await gmApi.must<{ isShared: boolean }[]>('GET', N))[0]?.isShared).toBe(true);
});

test('pings: a held click fills a gauge then pings for everyone; Alt = alert; the GM\'s Shift ping centres the player\'s map', async ({ gm, player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await mapSettled(gm);
  await mapSettled(player);

  // Plain ping: the gauge shows while held, the GM sees the ping with the player's name.
  const p = await mapPoint(player, 700, 500);
  // The gauge only lives while the button is held (< 0.5 s): watch for it.
  await player.evaluate(() => {
    const w = window as unknown as { gaugeSeen: boolean };
    w.gaugeSeen = false;
    new MutationObserver(() => { if (document.querySelector('.mp-gauge')) w.gaugeSeen = true; })
      .observe(document.body, { childList: true, subtree: true });
  });
  await player.mouse.move(p.x, p.y);
  await player.mouse.down();
  await expect.poll(() => player.evaluate(() => (window as unknown as { gaugeSeen: boolean }).gaugeSeen)).toBe(true);
  const ping = gm.locator('.mp-ping[data-kind="ping"]');
  // (The ping box itself is 0 × 0: its rings, dot and label are drawn around the point.)
  await expect(ping.locator('.mp-label')).toBeVisible();
  await expect(ping.locator('.mp-label')).toHaveText('e2e-joueur');
  await player.mouse.up();
  await expect(player.locator('.mp-gauge')).toHaveCount(0);
  await expect(ping).toHaveCount(0, { timeout: 5_000 });

  // A quick click does not ping.
  await player.mouse.click(p.x, p.y);
  await player.waitForTimeout(700);
  await expect(gm.locator('.mp-ping')).toHaveCount(0);

  // Alt: alert ping.
  await player.keyboard.down('Alt');
  await player.mouse.down();
  await expect(gm.locator('.mp-ping[data-kind="alert"] .mp-alert')).toBeVisible();
  await player.mouse.up();
  await player.keyboard.up('Alt');

  // GM, Shift: every screen centres on the point.
  const far = await mapPoint(gm, 1400, 950);
  await gm.mouse.move(far.x, far.y);
  await gm.keyboard.down('Shift');
  await gm.mouse.down();
  await expect(player.locator('.mp-ping[data-kind="focus"], .mp-arrow')).not.toHaveCount(0);
  await gm.mouse.up();
  await gm.keyboard.up('Shift');
  await expect.poll(async () => {
    const at = await mapPoint(player, 1400, 950);
    const box = (await player.locator('.canvas-container').boundingBox())!;
    return Math.hypot(at.x - (box.x + box.width / 2), at.y - (box.y + box.height / 2));
  }, { timeout: 5_000 }).toBeLessThan(40);
});

test('live cursors: the GM sees the player\'s cursor move on the map, gone when it leaves; P hides them', async ({ gm, player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await mapSettled(gm);
  await mapSettled(player);

  // (The cursor box itself is 0 × 0: dot and name are drawn around its point.)
  const cursorBox = gm.locator('.lc-cursor', { hasText: 'e2e-joueur' });
  const cursor = cursorBox.locator('.lc-name');
  const a = await mapPoint(player, 600, 400);
  await player.mouse.move(a.x, a.y);
  await player.mouse.move(a.x + 40, a.y + 20, { steps: 4 });
  await expect(cursor).toBeVisible();
  // Drawn where the player's mouse is, on the GM's own view of the level.
  await expect.poll(async () => {
    const box = (await cursorBox.locator('.lc-dot').boundingBox())!;
    const k = await mapScale(player);
    const at = await mapPoint(gm, 600 + 40 / k, 400 + 20 / k);
    return Math.hypot(box.x + box.width / 2 - at.x, box.y + box.height / 2 - at.y);
  }, { timeout: 5_000 }).toBeLessThan(30);

  // Over the interface: off the map, the cursor disappears.
  await player.locator('.sg-topbar').hover();
  await expect(cursorBox).toHaveCount(0);

  // P on the GM's page: the others' cursors are hidden (remembered on this device).
  await player.mouse.move(a.x, a.y);
  await expect(cursor).toBeVisible();
  await gm.keyboard.press('p');
  await expect(gm.locator('.live-cursors')).toHaveCount(0);
  await expect(gm.locator('.tb-cursors')).toHaveAttribute('aria-pressed', 'false');
  await gm.keyboard.press('p');
  await expect(gm.locator('.tb-cursors')).toHaveAttribute('aria-pressed', 'true');
});

test('push-to-talk: the GM picks it in the voice settings, holds T, the player sees them speak', async ({ gm, player, data }) => {
  const c = await data.campaign();
  await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });

  await gm.locator('.voice-settings-btn').click();
  await gm.locator('.voice-menu').getByRole('button', { name: 'Appuyer pour parler' }).click();
  await expect(gm.locator('.voice-menu .vm-key kbd')).toHaveText('T');
  await gm.keyboard.press('Escape');
  // On (no microphone in the test browser: push-to-talk works without it).
  await gm.locator('.voice-toggle').click();
  await expect(gm.locator('.voice-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(gm.locator('.voice-hold')).toContainText('Maintenir T');

  const gmTalking = player.locator('.member--talk');
  await expect(gmTalking).toHaveCount(0);
  await gm.keyboard.down('t');
  await expect(gm.locator('.voice-hold--on')).toBeVisible();
  await expect(gmTalking).toHaveCount(1);
  await gm.keyboard.up('t');
  await expect(gmTalking).toHaveCount(0, { timeout: 5_000 });

  // U turns the voice off.
  await gm.keyboard.press('u');
  await expect(gm.locator('.voice-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('device memory: hidden light icons and closed playlists stay so after a reload', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  await gmApi.must('POST', `/map/stage/${c.stageId}/lights`, {
    mapStageId: c.stageId, rangeMeters: 4, attenuationMeters: 0, intensity: 1, animation: 'none', isActive: true,
    positionX: 200, positionY: 200, colorHex: '#ff8800',
  });
  await gmApi.must('POST', `/playlist/campaign/${c.id}`, { name: 'Taverne' });
  await openGame(gm, c.id);

  // Light icons hidden from the Lights menu.
  await gm.getByRole('button', { name: 'Préparer' }).click();
  await expect(gm.locator('.light-marker')).toHaveCount(1);
  await gm.getByRole('button', { name: 'Lumières' }).click();
  await gm.getByRole('switch', { name: 'Afficher les icônes' }).click();
  await expect(gm.locator('.light-marker')).toHaveCount(0);
  await gm.keyboard.press('Escape');

  // A playlist closed in the Music panel.
  await openPanel(gm, 'Musique');
  const list = gm.locator('.mp-list-toggle', { hasText: 'Taverne' });
  await expect(list).toHaveAttribute('aria-expanded', 'true');
  await list.click();
  await expect(list).toHaveAttribute('aria-expanded', 'false');

  await openGame(gm, c.id);
  await gm.getByRole('button', { name: 'Préparer' }).click();
  await expect(gm.locator('.light-marker')).toHaveCount(0);
  await openPanel(gm, 'Musique');
  await expect(gm.locator('.mp-list-toggle', { hasText: 'Taverne' })).toHaveAttribute('aria-expanded', 'false');
});

test('pins panel: every pin of the campaign by level; a pin of another level takes the GM there', async ({ gm, data, gmApi }) => {
  const c = await data.campaign();
  type Stage = { id: string; level: number; name: string | null };
  const stages = async () => (await gmApi.must<{ id: string; stages: Stage[] }[]>('GET', `/map/${c.id}/all`))[0]!.stages;
  const ground = (await stages()).find((s) => s.id === c.stageId)!;
  await gmApi.must('POST', `/map/stage/${c.mapId}`, { ...ground, id: '00000000-0000-0000-0000-000000000000', level: 1, name: 'Grenier' });
  const attic = (await stages()).find((s) => s.level === 1)!;
  const pin = (stageId: string, title: string) => gmApi.must('POST', '/mappin', {
    mapStageId: stageId, posX: 300, posY: 300, type: 'Text', title, content: '<p>x</p>', isVisibleToPlayers: false,
  });
  await pin(c.stageId, 'Coffre du hall');
  await pin(attic.id, 'Malle du grenier');
  await openGame(gm, c.id);

  await openPanel(gm, 'Épingles');
  // Both levels listed, the shown one first and marked "Ici".
  const heads = gm.locator('.pp-level-head');
  await expect(heads).toHaveCount(2);
  await expect(heads.first()).toContainText('Ici');
  await expect(gm.getByRole('button', { name: /Coffre du hall/ })).toBeVisible();
  const atticPin = gm.getByRole('button', { name: /Aller au niveau Grenier et centrer sur Malle du grenier/ });
  await expect(atticPin).toBeVisible();

  // A pin of the other level: the GM's view goes there, and it becomes the shown level.
  await atticPin.click();
  await expect.poll(() => pinia<number>(gm, 's.map.currentStageLevel')).toBe(1);
  await expect(gm.locator('.pp-level--here .pp-level-head')).toContainText('Grenier');
});

/** Waits until the page's map stops gliding (the camera centres on the player's token at opening). */
async function mapSettled(page: import('@playwright/test').Page): Promise<void> {
  const transform = () => page.evaluate(() => (document.querySelector('.map-stage') as HTMLElement).style.transform);
  await expect(async () => {
    const a = await transform();
    await page.waitForTimeout(200);
    expect(await transform()).toBe(a);
  }).toPass({ timeout: 10_000 });
}

/** Zoom of the page's map (scale of .map-stage). */
async function mapScale(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const m = /scale\(([\d.]+)\)/.exec((document.querySelector('.map-stage') as HTMLElement).style.transform);
    return m ? Number(m[1]) : 1;
  });
}

test('rules: the player opens them with G, jumps to a section, widens the panel, finds the place again', async ({ player, data }) => {
  const c = await data.campaign();
  await openGame(player, c.id);
  const map = player.locator('.map-stage');
  await map.click({ position: { x: 5, y: 5 } });
  await player.keyboard.press('g');
  const panel = player.locator('.sg-sidebar [role="tabpanel"]');
  await expect(panel.getByRole('heading', { level: 2, name: 'Règles' })).toBeVisible();
  await expect(panel.locator('.rules-system-name')).toHaveText('D20 Express');

  // A section from the table of contents, named in the sticky bar.
  const toc = panel.getByRole('button', { name: /Sommaire/ });
  await toc.click();
  await panel.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: '3. Combat' }).click();
  await expect(panel.getByRole('heading', { level: 2, name: '3. Combat' })).toBeInViewport();
  await expect(toc).toContainText('3. Combat');

  // Wider panel: the whole HUD follows, remembered on the device.
  const before = (await panel.boundingBox())!.width;
  await panel.getByRole('button', { name: 'Élargir le panneau' }).click();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeGreaterThan(before + 100);
  expect(await player.evaluate(() => localStorage.getItem('noctaris:rules-wide'))).toBe('true');

  // Closed with Escape (search and menu closed), reopened: still at "3. Combat".
  await panel.locator('.doc-toc-btn').focus();
  await player.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await openPanel(player, 'Règles');
  await expect(panel.getByRole('heading', { level: 2, name: '3. Combat' })).toBeInViewport();
  await panel.getByRole('button', { name: 'Remettre le panneau à sa largeur' }).click();
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeLessThan(before + 20);
});

test('generic system: the player\'s sheet follows the GM\'s settings live; a roll under the value says success', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'generic' });
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  const cfg = {
    rollMode: 'under', dieSides: 100,
    groups: [{ id: 'g1', name: 'Attributs', stats: [{ id: 'vig', name: 'Vigueur', default: 100 }] }],
    gauges: [{ id: 'san', name: 'Santé mentale', color: '#aa00ff', max: 60 }],
    defense: { enabled: true, name: 'Parade' },
    initiative: { dieSides: 20, statId: 'vig' },
  };
  await gmApi.must('PUT', `/campaign/${c.id}/system-config`, cfg);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar button[aria-label="Fiche"]').click();
  const sheet = player.locator('.gsheet').last();
  await expect(sheet.locator('.g-res-label', { hasText: 'Santé mentale' })).toBeVisible();
  await expect(sheet.locator('.g-defense')).toContainText('Parade');

  // 1d100 under 100: always a success, said in the GM's chat.
  await openPanel(gm, 'Chat');
  await sheet.getByRole('button', { name: 'Lancer Vigueur (100)' }).click();
  await expect(gm.locator('.chat-msgs')).toContainText('réussite (≤ 100)', { timeout: 15_000 });

  // The GM renames the stat: the player's open sheet follows.
  await gmApi.must('PUT', `/campaign/${c.id}/system-config`, { ...cfg, groups: [{ id: 'g1', name: 'Attributs', stats: [{ id: 'vig', name: 'Endurance', default: 100 }] }] });
  await expect(sheet.getByRole('button', { name: 'Lancer Endurance (100)' })).toBeVisible({ timeout: 15_000 });

  // A line of this character only, in the GM's group (shown with its medallions), kept by the server.
  await sheet.getByRole('button', { name: 'Ajouter à Attributs' }).click();
  await player.keyboard.type('Crochetage');
  await sheet.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(sheet.locator('.g-medal-name', { hasText: 'Crochetage' })).toBeVisible();
  await expect.poll(async () => JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}')).extras?.[0])
    .toMatchObject({ name: 'Crochetage', groupId: 'g1' });

  // The GM opens the sheet from the character's configuration (a modal window): typing reaches the sheet.
  await openPanel(gm, 'Acteurs');
  const row = actorRow(gm, cast.aria.name);
  await row.hover();
  await row.getByRole('button', { name: 'Configurer' }).click();
  await gm.locator('.char-config').getByRole('button', { name: 'Fiche' }).click();
  const gmSheet = gm.locator('.gsheet').last();
  await gmSheet.getByRole('button', { name: 'Ajouter à Attributs' }).click();
  await gm.keyboard.type('Pistage');
  await gmSheet.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(gmSheet.locator('.g-medal-name', { hasText: 'Pistage' })).toBeVisible();
});

test('sheets in English: a player in English sees the D20 Express and Les Cendres sheets in English, rolls in English; the GM stays in French', async ({ gm, player, data }) => {
  const openSheet = async (tokenId: string, sheetLabel: RegExp) => {
    await expect(async () => {
      const p = await mapPoint(player, 125, 125);
      await player.mouse.click(p.x, p.y);
      expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(tokenId);
    }).toPass({ timeout: 15_000 });
    await player.locator('.sg-tokenbar').getByRole('button', { name: sheetLabel }).click();
  };

  // D20 Express, in French first: names and data come from the system's own texts.
  const c = await data.campaign();
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await openSheet(cast.ariaToken, /^Fiche$/);
  const sheet = player.locator('.sheet-root').last();
  await expect(sheet).toContainText('Statistiques');
  await expect(sheet).toContainText('Agilité');

  // A condition set by the GM: each reads its name in their own language.
  type Definition = { id: string; key: string };
  const prone = (await data.gmApi.must<Definition[]>('GET', '/admin/conditions')).find((d) => d.key === 'prone')!;
  await data.gmApi.must('POST', `/token/${cast.ariaToken}/conditions`, { conditionDefinitionId: prone.id });
  await expect(player.locator('.sg-tokenbar').getByLabel('À terre')).toBeVisible();

  // The player switches to English (memorised on the device): sheet, talents and attack names follow.
  await player.evaluate(() => localStorage.setItem('noctaris_locale', 'en'));
  await player.reload();
  await openGame(player, c.id, { tokens: 3 });
  await openSheet(cast.ariaToken, /^Sheet$/);
  await expect(player.locator('.sg-tokenbar').getByLabel('Prone')).toBeVisible();
  const sheetEn = player.locator('.sheet-root').last();
  await expect(sheetEn).toContainText('Attributes');
  await expect(sheetEn).toContainText('Agility');
  await expect(sheetEn).toContainText('Born mage');
  await expect(sheetEn).toContainText('Creation points');

  // A roll goes to the chat in the language of who rolls: the French GM reads "Strength".
  await openPanel(gm, 'Chat');
  await sheetEn.locator('.stat-card', { hasText: 'Strength' }).click();
  await expect(gm.locator('.chat-msgs')).toContainText('Strength', { timeout: 15_000 });
  await expect(gm.locator('.sg-sidebar [role="tab"][aria-label="Acteurs"]')).toHaveCount(1);

  // Les Cendres in English: the terms of its English rules, a plural, a preset named in English.
  const lc = await data.campaign({ gameSystemKey: 'les-cendres' });
  await data.permissions(lc.id, true);
  const lcCast = await data.cast(lc);
  await openGame(player, lc.id, { tokens: 3 });
  await openSheet(lcCast.ariaToken, /^Sheet$/);
  const lcSheet = player.locator('.lc-sheet').last();
  await expect(lcSheet.getByRole('tab', { name: 'Status' })).toBeVisible();
  await expect(lcSheet).toContainText('Survival resources');
  await lcSheet.getByRole('tab', { name: 'Combat' }).click();
  await expect(lcSheet).toContainText('Wits');
  await expect(lcSheet).toContainText('Mouth');
  await lcSheet.getByRole('button', { name: 'Add a weapon' }).click();
  await lcSheet.locator('.preset-chips .q-chip', { hasText: 'Pistol' }).click();
  await expect(lcSheet.getByRole('textbox', { name: 'Name' })).toHaveValue('Pistol');
  await lcSheet.getByRole('tab', { name: 'Growth' }).click();
  await expect(lcSheet).toContainText('Survival techniques');
  await expect(lcSheet).toContainText('Scaly skin');
});

test('5E sheet: computed values, Shift = Advantage in the chat, Temporary HP lost first, spell slots of the class', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  // A level 3 Wizard, Int 16, Dex 14: spell save DC 8 + 3 + 2 = 13, AC 12, slots 4 + 2.
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { classKey: 'wizard', level: 3, abilities: { int: 16, dex: 14 }, hpTemp: 2 });
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();
  const sheet = player.locator('.dnd-sheet').last();
  await expect(sheet.locator('.dnd-ac-val')).toHaveText('12');
  await expect(sheet).toContainText('Perception passive');
  await expect(sheet.locator('.dnd-skill', { hasText: 'Arcanes' })).toContainText('+3');

  // Shift + click = Advantage: two d20 in the GM's chat, one struck through.
  await openPanel(gm, 'Chat');
  await sheet.getByRole('button', { name: 'Test de Force' }).click({ modifiers: ['Shift'] });
  const last = gm.locator('.chat-roll').last();
  await expect(last).toContainText('Avantage', { timeout: 15_000 });
  await expect(last.locator('.chat-die')).toHaveCount(2);
  await expect(last.locator('.chat-die--dropped')).toHaveCount(1);

  // 3 damage: the 2 Temporary HP go first, then 1 HP.
  const max = JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}')).pvMax as number;
  await sheet.getByLabel('Montant').fill('3');
  await sheet.getByRole('button', { name: 'Dégâts', exact: true }).click();
  await expect.poll(async () => {
    const s5 = JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}'));
    return `${s5.hpTemp}/${s5.pvCurrent}`;
  }).toBe(`0/${max - 1}`);

  // Spells tab: spellcasting of the class at its level.
  await sheet.getByRole('tab', { name: 'Sorts' }).click();
  await expect(sheet.locator('.dnd-spell-dc')).toContainText('13');
  await expect(sheet.locator('.dnd-slot-row').nth(0).locator('button')).toHaveCount(4);
  await expect(sheet.locator('.dnd-slot-row').nth(1).locator('button')).toHaveCount(2);

  // Equipment: a Dagger (Finesse: Dex +2, proficiency +2 = +4) and a Leather Armor the Wizard has no training with.
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { weapons: [{ key: 'dagger' }], armorKey: 'leather' });
  await expect(sheet.getByText('Armure sans formation : vous ne pouvez pas lancer de sorts.')).toBeVisible();
  await sheet.getByRole('tab', { name: 'Combat' }).click();
  const dagger = sheet.locator('.dnd-weapon', { hasText: 'Dague' });
  await expect(dagger.locator('.p5-roll').first()).toContainText('+4');
  await expect(dagger.locator('.p5-dis')).toHaveCount(1);
  await expect(sheet.locator('.p5-warn')).toContainText('Sans formation à cette armure');
  // Shift (Advantage) + the armor's Disadvantage cancel out: one d20 in the chat.
  await dagger.locator('.p5-roll').first().click({ modifiers: ['Shift'] });
  const cancelled = gm.locator('.chat-roll').last();
  await expect(cancelled).toContainText('annulés', { timeout: 15_000 });
  await expect(cancelled.locator('.chat-die')).toHaveCount(1);
  // A weapon added from the SRD list.
  await sheet.locator('.p5-add-weapon input').fill('Arc co');
  await player.locator('.q-menu .q-item', { hasText: 'Arc court' }).click();
  await expect(sheet.locator('.dnd-weapon', { hasText: 'Arc court' })).toBeVisible();
  await expect.poll(async () => JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}')).weapons?.length).toBe(2);

  // The window stretches by its corner (the sheet lays itself out wider), the size is kept, double click = back.
  const card = player.locator('.sheet-card').last();
  const before = (await card.boundingBox())!;
  const corner = card.locator('.sheet-resize--se');
  const c0 = (await corner.boundingBox())!;
  await player.mouse.move(c0.x + 8, c0.y + 8);
  await player.mouse.down();
  await player.mouse.move(c0.x + 308, c0.y + 108, { steps: 6 });
  await player.mouse.up();
  const after = (await card.boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width + 250);
  expect(Math.abs(after.x - before.x)).toBeLessThan(4);
  const saved = await player.evaluate(() => JSON.parse(localStorage.getItem('noctaris:sheet-dialog-pos') ?? '{}') as { w?: number });
  expect(saved.w).toBeGreaterThan(before.width + 250);
  await sheet.getByRole('tab', { name: 'Caractéristiques' }).click();
  await player.screenshot({ path: test.info().outputPath('wide-sheet.png') });
  await corner.dblclick();
  await expect.poll(async () => Math.round((await card.boundingBox())!.width)).toBe(Math.round(before.width));
});

test('5E spells: always prepared by the subclass, the manager keeps the class table, casting spends a slot and rolls, Concentration asks a save', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  // A level 3 Cleric (Life Domain), Wis 16: 3 cantrips, 6 prepared spells, slots 4 + 2.
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { classKey: 'cleric', level: 3, subclass: true, abilities: { wis: 16, con: 14 }, created: true });
  const read = async () => JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}'));
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();
  const sheet = player.locator('.dnd-sheet').last();
  await sheet.getByRole('tab', { name: 'Sorts' }).click();
  await expect(sheet.locator('.ss-count', { hasText: 'Sorts mineurs' })).toHaveText('Sorts mineurs 0 / 3');
  await expect(sheet.locator('.ss-count', { hasText: 'Préparés' })).toHaveText('Préparés 0 / 6');
  // Life Domain Spells: always prepared, with the official text.
  const bless = sheet.locator('[data-spell="bless"]');
  await expect(bless).toContainText('Toujours préparé');
  await bless.getByRole('button', { name: 'Bénédiction', exact: true }).click();
  await expect(bless).toContainText('Temps d’incantation');

  // The manager: a cantrip, a prepared spell found by its name.
  await sheet.getByRole('button', { name: 'Gérer les sorts' }).click();
  const dlg = player.locator('.ss-dialog');
  await dlg.getByRole('tab', { name: 'Sorts mineurs' }).click();
  await dlg.locator('.ss-option', { hasText: 'Flamme sacrée' }).click();
  await dlg.getByRole('tab', { name: 'Préparés' }).click();
  await dlg.getByLabel('Chercher un sort').fill('rayon tra');
  await dlg.locator('.ss-option', { hasText: 'Rayon traçant' }).click();
  await expect.poll(async () => { const s5 = await read(); return `${s5.cantrips?.join()}|${s5.prepared?.join()}`; }).toBe('sacredFlame|guidingBolt');
  await player.keyboard.press('Escape');
  await expect(sheet.locator('[data-spell="guidingBolt"]')).toBeVisible();

  // Cure Wounds with a level 1 slot: 2d8 + Wis 3 + Disciple of Life (2 + 1) to the chat, the slot spent.
  await openPanel(gm, 'Chat');
  await sheet.locator('[data-spell="cureWounds"]').getByRole('button', { name: 'Lancer Soins' }).click();
  const castDlg = player.locator('.ss-dialog');
  await expect(castDlg.locator('.ss-way.on')).toContainText('Emplacement de niveau 1');
  await castDlg.getByRole('button', { name: 'Lancer', exact: true }).click();
  await expect(gm.locator('.chat-roll').last()).toContainText('Soins : Soins', { timeout: 15_000 });
  await expect(gm.locator('.chat-roll').last()).toContainText('2d8+6');
  await expect.poll(async () => (await read()).spellSlotsUsed?.[0]).toBe(1);

  // Bless (Concentration), then damage: a Constitution save DC 10; the roll settles it.
  await bless.getByRole('button', { name: 'Lancer Bénédiction' }).click();
  await castDlg.getByRole('button', { name: 'Lancer', exact: true }).click();
  await expect(sheet.locator('.ss-conc')).toContainText('Concentration : Bénédiction');
  await expect.poll(async () => (await read()).concentration?.key).toBe('bless');
  await sheet.getByRole('tab', { name: 'Caractéristiques' }).click();
  await sheet.getByLabel('Montant').fill('4');
  await sheet.getByRole('button', { name: 'Dégâts', exact: true }).click();
  await expect.poll(async () => (await read()).concentrationDc).toBe(10);
  await sheet.getByRole('tab', { name: 'Sorts' }).click();
  await player.screenshot({ path: test.info().outputPath('spells.png') });
  await sheet.getByRole('button', { name: 'Jet de Constitution (DD 10)' }).click();
  await expect(gm.locator('.chat-roll').last()).toContainText('Concentration (Bénédiction)', { timeout: 15_000 });
  await expect.poll(async () => (await read()).concentrationDc).toBe(0);
});

test('5E creatures: the GM adds an SRD creature from the Actors panel, each token rolls its HP, the stat block rolls', async ({ gm, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  await openGame(gm, c.id);
  await openPanel(gm, 'Acteurs');
  await gm.getByRole('button', { name: 'Créature du SRD' }).click();
  const dlg = gm.locator('.crp');
  await dlg.getByLabel('Chercher une créature').fill('combattant gob');
  await dlg.locator('.crp-item', { hasText: 'Combattant gobelin' }).click();
  await expect(dlg.locator('.sb')).toContainText('Cimeterre');
  await dlg.getByText('PV lancés pour chaque jeton').click();
  await dlg.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(dlg).toContainText('Combattant gobelin ajouté', { timeout: 15_000 });
  await gm.keyboard.press('Escape');
  await expect(actorRow(gm, 'Combattant gobelin')).toBeVisible();

  // Two tokens: each rolls its own HP (3d6), one sheet each.
  const gob = await characterOf<{ id: string; tokensShareSheet: boolean }>(gm, 'Combattant gobelin');
  expect(gob?.tokensShareSheet).toBe(false);
  await data.token(gob!.id, c.stageId, 300, 100);
  await data.token(gob!.id, c.stageId, 400, 100);
  const tokens = (await gmApi.must('GET', `/token/all/stage/${c.stageId}`) as { character?: { id: string }; sheetData?: string }[])
    .filter((t) => t.character?.id === gob!.id).map((t) => JSON.parse(t.sheetData ?? '{}') as { hpRolled: number; pvMax: number });
  expect(tokens).toHaveLength(2);
  for (const t of tokens) { expect(t.hpRolled).toBeGreaterThanOrEqual(3); expect(t.hpRolled).toBeLessThanOrEqual(18); expect(t.pvMax).toBe(t.hpRolled); }

  // The stat block on the sheet: AC, an attack rolled to the chat (secret for the GM).
  await openGame(gm, c.id, { tokens: 2 });
  await expect(async () => {
    const p = await mapPoint(gm, 325, 125);
    await gm.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(gm, 's.token.selected.tokenId')).not.toBeNull();
  }).toPass({ timeout: 15_000 });
  await gm.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();
  const block = gm.locator('.dnd-sheet .sb').last();
  await expect(block.locator('.dnd-ac-val')).toHaveText('15');
  await openPanel(gm, 'Chat');
  await block.locator('.dnd-attack').first().click();
  await expect(gm.locator('.chat-roll').last()).toContainText('Attaque : Cimeterre', { timeout: 15_000 });
  await gm.screenshot({ path: test.info().outputPath('creature.png') });
});

test('5E XP: ending a combat with a defeated SRD creature offers its XP, split between the characters and said in the chat', async ({ gm, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  const cast = await data.cast(c);
  const bren = await data.character(c, 'Bren');
  const brenToken = await data.token(bren.id, c.stageId, 150, 100);
  await gmApi.must('PUT', `/character/${cast.aria.id}/sheet`, { classKey: 'wizard', level: 1, xp: 0 });
  await gmApi.must('PUT', `/character/${bren.id}/sheet`, { classKey: 'fighter', level: 1, xp: 10 });
  // Two goblin warriors (50 XP each), one sheet per token; the first is down.
  for (const tok of [cast.goblin1, cast.goblin2]) await gmApi.must('PUT', `/character/${cast.goblin.id}/sheet?tokenId=${tok}`, { monster: 'goblinWarrior' });
  await gmApi.must('PUT', `/character/${cast.goblin.id}/sheet?tokenId=${cast.goblin1}`, { pvCurrent: 0 });
  const fight = await gmApi.must<{ id: string }>('POST', `/campaign/${c.id}/combat`, {});
  for (const tok of [cast.ariaToken, brenToken, cast.goblin1, cast.goblin2]) await gmApi.call('POST', `/campaign/${c.id}/combat/${fight.id}/join`, { tokenId: tok, initiative: 10 });

  await openGame(gm, c.id, { tokens: 4 });
  await openPanel(gm, 'Combat');
  // GM tools in one menu: add, award XP, end.
  await expect(gm.locator('.cp-actions')).toBeInViewport();
  await gm.locator('.cp-actions').click();
  const menu = gm.locator('.q-menu.sg-pop');
  await expect(menu.getByText('Donner les PX')).toBeVisible();
  await menu.getByText('Terminer le combat').click();
  await gm.locator('.seuil-dialog-danger, .seuil-dialog-ok').filter({ hasText: 'Terminer' }).click();

  // Offered by itself: only the defeated goblin ticked, 50 XP for Aria and Bren.
  const dlg = gm.locator('.xpa');
  await expect(dlg).toBeVisible({ timeout: 15_000 });
  await expect(dlg.locator('.xpa-tag')).toHaveCount(1);
  await expect(dlg.locator('.xpa-total')).toContainText('Total : 50 PX');
  await dlg.getByRole('button', { name: 'Donner 25 PX chacun' }).click();
  await expect(dlg).toBeHidden({ timeout: 15_000 });
  await openPanel(gm, 'Chat');
  await expect(gm.locator('.sg-chat')).toContainText('50 PX gagnés, 25 chacun', { timeout: 15_000 });
  const xpOf = async (id: string) => (JSON.parse(String((await data.getCharacter(id)).sheetData ?? '{}')) as { xp: number }).xp;
  expect(await xpOf(cast.aria.id)).toBe(25);
  expect(await xpOf(bren.id)).toBe(35);
});

test('5E guided creation: a never saved sheet opens the steps, the character is built by the rules, then levels up', async ({ gm, player, data, gmApi }) => {
  const c = await data.campaign({ gameSystemKey: 'srd5e' });
  await data.permissions(c.id, true);
  const cast = await data.cast(c);
  await openGame(gm, c.id, { tokens: 3 });
  await openGame(player, c.id, { tokens: 3 });
  await expect(async () => {
    const p = await mapPoint(player, 125, 125);
    await player.mouse.click(p.x, p.y);
    expect(await pinia<string | null>(player, 's.token.selected.tokenId')).toBe(cast.ariaToken);
  }).toPass({ timeout: 15_000 });
  await player.locator('.sg-tokenbar').getByRole('button', { name: 'Fiche' }).click();

  // The sheet was never saved: the guided creation opens for its player.
  const wiz = player.locator('.p5w');
  await expect(wiz).toBeVisible();
  const next = wiz.getByRole('button', { name: 'Suivant' });
  // 1. Class: Rogue.
  await wiz.locator('.p5w-card', { hasText: 'Roublard' }).click();
  await next.click();
  // 2. Origin: Criminal (feat Alert), Drow Elf, two languages.
  await wiz.locator('.p5w-card', { hasText: 'Criminel' }).click();
  await wiz.locator('.p5w-card', { hasText: 'Elfe' }).click();
  await wiz.locator('.p5w-chip', { hasText: 'Drow' }).click();
  await expect(wiz).toContainText('36 m');
  const langs = wiz.locator('.sc', { hasText: 'Langues' });
  await langs.getByRole('button', { name: 'Elfique' }).click();
  await langs.getByRole('button', { name: 'Nain' }).click();
  await next.click();
  // 3. Ability scores: Standard Array as the SRD suggests for a Rogue, then +2 Dex, +1 Con.
  await wiz.getByRole('button', { name: 'Répartition conseillée' }).click();
  await wiz.locator('tr', { hasText: 'Dextérité' }).getByRole('button', { name: '+2', exact: true }).click();
  await wiz.locator('tr', { hasText: 'Constitution' }).getByRole('button', { name: '+1', exact: true }).click();
  await expect(wiz.locator('tr', { hasText: 'Dextérité' })).toContainText('17');
  await next.click();
  // 4. Skills: 4 of the Rogue's, Keen Senses, Expertise ×2, a language of Thieves' Cant.
  const classSkills = wiz.locator('.sc', { hasText: 'Compétences de classe' });
  for (const k of ['Acrobaties', 'Athlétisme', 'Tromperie', 'Intuition']) await classSkills.getByRole('button', { name: k }).click();
  await wiz.locator('.sc', { hasText: 'Sens aiguisés' }).getByRole('button', { name: 'Perception' }).click();
  const expertise = wiz.locator('.sc', { hasText: 'Expertise' });
  await expertise.getByRole('button', { name: 'Discrétion' }).click();
  await expertise.getByRole('button', { name: 'Perception' }).click();
  await wiz.locator('.sc', { hasText: 'Argot des voleurs' }).getByRole('button', { name: 'Gobelin' }).click();
  await next.click();
  // 5. Equipment: A and A (default).
  await expect(wiz.locator('.p5w-card.on')).toHaveCount(2);
  await next.click();
  // 6. Summary: HP 8 + 2, AC Leather 11 + Dex 3, initiative Dex 3 + Alert 2.
  const top = wiz.locator('.p5w-sum-top');
  await expect(top).toContainText('10');
  await expect(top).toContainText('14');
  await expect(top).toContainText('+5');
  await wiz.getByRole('button', { name: 'Créer le personnage' }).click();
  await expect(wiz).toBeHidden();

  type S = { classKey: string; abilities: Record<string, number>; skills: Record<string, number>; weapons: { key: string; qty: number }[]; currency: { gp: number }; created: boolean; speciesOption: string; pvMax: number; ac: number; initiative: number; level: number; choices: Record<string, string[]> }
  const read = async () => JSON.parse(String((await data.getCharacter(cast.aria.id)).sheetData ?? '{}')) as S;
  await expect.poll(async () => (await read()).created).toBe(true);
  const s5 = await read();
  expect(s5.classKey).toBe('rogue');
  expect(s5.speciesOption).toBe('drow');
  expect(s5.abilities.dex).toBe(17);
  expect(s5.skills.stealth).toBe(2);
  expect(s5.skills.perception).toBe(2);
  expect(s5.skills.acrobatics).toBe(1);
  expect(`${s5.pvMax}/${s5.ac}/${s5.initiative}`).toBe('10/14/5');
  expect(s5.weapons.find((w) => w.key === 'dagger')?.qty).toBe(4);
  expect(s5.currency.gp).toBe(24);
  expect(s5.choices.languages).toEqual(['elvish', 'dwarvish']);
  // The rest of the equipment went to the inventory.
  await expect.poll(async () => (await gmApi.must<unknown[]>('GET', `/character/${cast.aria.id}/inventory?campaignId=${c.id}`)).length).toBe(7);

  // The sheet: Sneak Attack on the dagger, the features of the class and the species, the feat.
  const sheet = player.locator('.dnd-sheet').last();
  await expect(sheet.locator('.dnd-ac-val')).toHaveText('14');
  await sheet.getByRole('tab', { name: 'Combat' }).click();
  const dagger = sheet.locator('.dnd-weapon', { hasText: 'Dague' });
  await expect(dagger).toContainText('× 4');
  await expect(dagger).toContainText('1d6');
  await expect(sheet.locator('.dnd-unarmed')).toContainText('Attaque à mains nues');
  await sheet.getByRole('tab', { name: 'Aptitudes' }).click();
  await expect(sheet.locator('[data-key="rogue.sneakAttack"]')).toContainText('Attaque sournoise 1d6');
  await expect(sheet.locator('[data-key="rogue.expertise"]')).toContainText('Discrétion');
  await expect(sheet.locator('[data-key="trait.elf.elvenLineage"]')).toContainText('Drow');
  await expect(sheet.locator('[data-key="feat.alert"]')).toContainText('Vigilant');
  await sheet.locator('[data-key="rogue.sneakAttack"] .sf-name').click();
  await expect(sheet.locator('[data-key="rogue.sneakAttack"]')).toContainText('Une fois par tour');
  await player.screenshot({ path: test.info().outputPath('features.png') });

  // Level up: level 2, fixed HP (5 + Con 2): 17.
  await sheet.getByRole('button', { name: 'Monter de niveau' }).click();
  const lvl = player.locator('.p5l');
  await expect(lvl).toContainText('Ruse');
  await lvl.getByRole('button', { name: 'Passer au niveau 2' }).click();
  await expect.poll(async () => { const r = await read(); return `${r.level}/${r.pvMax}`; }).toBe('2/17');
});
