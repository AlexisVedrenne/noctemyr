// Tokens out of sight never reach a player (backend Services/Sight).
//
// Same setup as access-control.mjs (API on an EMPTY database, or one where it already ran). The page's own rule
// (frontend/src/pixi/tokenSight.ts) says what the player must have; a simulated screen, fed by the snapshot and the
// events only, must have exactly that after every change of the level: same tokens, same places, nothing else.
//
//   node tests/integration/sight.mjs        # from the repo root; SEED=<n> replays a run
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const signalR = require('@microsoft/signalr');
const esbuild = require('esbuild');

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- the page's rule, compiled as it is ----------
const src = fileURLToPath(new URL('../../frontend/src', import.meta.url));
const bundle = await esbuild.build({ entryPoints: [`${src}/pixi/tokenSight.ts`], bundle: true, format: 'esm', write: false, alias: { src } });
const { tokensInSight } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

// ---------- http ----------
async function http(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Client-Id': 'sight-test', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, data };
}
async function must(method, path, token, body) {
  for (;;) {
    const r = await http(method, path, token, body);
    if (r.status === 429) { await sleep(5000); continue; }
    if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
}
const login = (pseudo) => must('POST', '/auth/login', null, { pseudo, password: PWD });

if ((await http('GET', '/auth/bootstrap/status')).data?.needed)
  await must('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
const admin = await login('admin');
const tag = Date.now().toString(36);
for (const [p, role] of [['sgm', ['22222222-2222-2222-2222-222222222222', 'Admin']], ['spl', ['33333333-3333-3333-3333-333333333333', 'Player']], ['sfr', ['33333333-3333-3333-3333-333333333333', 'Player']]])
  await must('POST', '/auth/register', admin.token, { pseudo: p + tag, password: PWD, email: `${p}${tag}@test.local`, firstName: p, lastName: p, roles: [{ id: role[0], name: role[1] }] });
const gm = await login('sgm' + tag);
const player = await login('spl' + tag);
const friendUser = await login('sfr' + tag);

// ---------- a level ----------
const GRID = 50, CELLS = 24;
const world = await must('POST', '/world', gm.token, { name: 'W', description: 'd', owner: { id: gm.user.id } });
const camp = await must('POST', '/campaign', gm.token, { name: 'Sight', description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: friendUser.user.id, role: 'Player' });
await must('POST', '/map', gm.token, { name: 'M', description: 'd', gridSize: GRID, showGrid: true, campaign: { id: camp.id } });
await must('POST', '/map', gm.token, { name: 'M2', description: 'd', gridSize: GRID, showGrid: true, campaign: { id: camp.id } });
await must('PUT', `/campaign/${camp.id}/status`, gm.token, { status: 'Active' });
const maps = await must('GET', `/map/${camp.id}/all`, gm.token);
const list = Array.isArray(maps) ? maps : (maps.maps ?? maps.dto);
const [stage, stage2] = list.map((m) => m.stages[0].id);

const typeId = (await must('GET', `/characterType/campaign/${camp.id}`, gm.token))[0].id;
async function character(name, owner, extra = {}) {
  const { dto } = await must('POST', '/character', gm.token, { name, type: { id: typeId }, campaign: { id: camp.id }, ...(owner ? { owner: { id: owner } } : {}) });
  if (Object.keys(extra).length) await configure(dto.id, extra);
  return dto.id;
}
async function configure(id, extra) {
  await must('PUT', '/character', gm.token, { ...(await must('GET', `/character/${id}`, gm.token)), type: { id: typeId }, ...extra });
}
const gmTokens = (s = stage) => must('GET', `/token/all/stage/${s}`, gm.token);
const place = (id, x, y, s = stage) => must('POST', `/token/${id}/${s}`, gm.token, { positionX: x * GRID, positionY: y * GRID, rotation: 0 });

// ---------- the player's screen ----------
const conn = new signalR.HubConnectionBuilder().withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => player.token }).configureLogging(signalR.LogLevel.None).build();
let screen = new Map();
let strays = 0;
const seenEvents = [];
conn.on('StageSnapshot', (s, p) => { if (s === stage) screen = new Map(p.tokens.map((t) => [t.id, t])); });
conn.on('TokenCreated', (s, t) => { seenEvents.push(['created', t.id, performance.now()]); if (s === stage) screen.set(t.id, t); });
conn.on('TokenDeleted', (s, id) => { if (s === stage) screen.delete(id); });
conn.on('TokenUpdated', (s, p) => {
  const t = screen.get(p.id);
  if (s !== stage || !t) { strays++; return; }
  Object.assign(t, p);
});
const other = [];
for (const ev of ['ConditionAdded', 'ConditionRemoved', 'TokenSheetUpdated', 'TokenMovedToStage']) conn.on(ev, (...a) => other.push([ev, ...a]));
await conn.start();
await conn.invoke('JoinCampaign', camp.id);
await conn.invoke('JoinStage', stage);
await conn.invoke('RequestStageSnapshot', stage);

/** What the page would show with any of the player's tokens selected, or none, one cell farther. */
async function expected() {
  const farther = (t) => ({ ...t, character: { ...t.character,
    visionRangeMeters: t.character.visionRangeMeters > 0 ? t.character.visionRangeMeters + 1 : 0,
    lightVisibilityRange: t.character.lightVisibilityRange > 0 ? t.character.lightVisibilityRange + 1 : 0 } });
  const [tokens, walls] = await Promise.all([gmTokens(), must('GET', `/map/stage/${stage}/walls`, gm.token)]);
  const far = tokens.map(farther);
  const own = far.filter((t) => t.character.owner?.id === player.user.id);
  const ids = new Set();
  for (const viewers of [own, ...own.map((t) => [t])]) for (const id of tokensInSight(far, viewers, own, walls, GRID)) ids.add(id);
  return tokens.filter((t) => ids.has(t.id));
}
const shape = (tokens) => JSON.stringify([...tokens].map((t) => [t.id, t.positionX, t.positionY]).sort());
/** A token the player's own step hides stays this long on their screen, where it was (StageSight.KeptAfterOwnStep). */
const KEPT = 3000;
let lastStep = -Infinity, atStep = new Set();
/**
 * The screen has what the rule says (events may take a moment). More only just after a step of the player: tokens it
 * already had, that have not moved since.
 */
async function agrees() {
  const want = await expected(), truth = new Map((await gmTokens()).map((t) => [t.id, t]));
  const ids = new Set(want.map((t) => t.id));
  const kept = (t) => performance.now() - lastStep < KEPT + 500 && atStep.has(t.id) && shape([t]) === shape(truth.has(t.id) ? [truth.get(t.id)] : []);
  for (let i = 0; i < 60; i++) {
    if (shape([...screen.values()].filter((t) => ids.has(t.id))) === shape(want) && [...screen.values()].every((t) => ids.has(t.id) || kept(t))) return true;
    await sleep(20);
  }
  return false;
}
/** Exactly what the rule says, once nothing is kept any more. */
async function settled() {
  await sleep(Math.max(0, lastStep + KEPT + 300 - performance.now()));
  return shape(screen.values()) === shape(await expected());
}

// ---------- a player without any token on the level ----------
const goblin = await character('Gobelin', null);
const friend = await character('Ami', friendUser.user.id);
for (const [x, y] of [[4, 4], [12, 4], [20, 20]]) await place(goblin, x, y);
await place(friend, 22, 2);
await sleep(300);
check('No token on the level, no fog: everything is seen', screen.size === 4, `${screen.size}`);
const stageConfig = await must('GET', `/map/stage/${stage}`, gm.token);
await must('PUT', '/map/stage/save/config', gm.token, { ...stageConfig, fogEnabled: true });
await sleep(300);
check('No token on the level, with the fog: only the tokens of the players', screen.size === 1 && [...screen.values()][0].character.id === friend, `${screen.size}`);
check('REST: the same list', (await must('GET', `/token/all/stage/${stage}`, player.token)).length === 1);

// ---------- coming into view, leaving it ----------
const hero = await character('Aria', player.user.id, { visionEnabled: true, visionRangeMeters: 5, visionAngleDeg: 360 });
await place(hero, 2, 4);
check('Their token placed: the tokens around, not the others', await agrees() && screen.size === 2, `${screen.size}`);
const heroToken = () => [...screen.values()].find((t) => t.character.id === hero);
const goblins = () => [...screen.values()].filter((t) => t.character.id === goblin);
const all = (await gmTokens()).filter((t) => t.character.id === goblin).sort((a, b) => (a.id < b.id ? -1 : 1));
check('The number of the token among those unseen ("Gobelin 1" of 3)', goblins()[0].labelNumber === all.findIndex((t) => t.id === goblins()[0].id) + 1);
check('The GM\'s character comes without its sheet', goblins()[0].character.sheetData == null && goblins()[0].character.publicSheet != null);

const far = all.find((t) => t.positionX === 12 * GRID);
const move = (who, t, x, y) => {
  // A step of one of the player's tokens, whoever makes it.
  if (who === player || screen.get(t.id)?.character.owner?.id === player.user.id) { lastStep = performance.now(); for (const id of screen.keys()) atStep.add(id); }
  return put(who, t, x, y);
};
const put = (who, t, x, y) => must('PUT', '/token', who.token, { id: t.id, positionX: x * GRID, positionY: y * GRID, rotation: 0 });
const before = strays;
await move(gm, far, 13, 5);
await sleep(200);
check('A token moving out of sight: nothing is received', strays === before && !screen.has(far.id));
const def = (await must('GET', '/admin/conditions', gm.token).catch(() => []))[0];
if (def) {
  await must('POST', `/token/${far.id}/conditions`, gm.token, { conditionDefinitionId: def.id });
  await sleep(200);
  check('A condition on a token out of sight: nothing is received', !other.some((e) => e[0] === 'ConditionAdded'));
}
await move(gm, far, 6, 4);
check('It comes into view: received whole', await agrees() && screen.has(far.id) && (!def || screen.get(far.id).conditions.length === 1));

// A closed door hides, even right behind it.
const wall = await must('POST', `/map/stage/${stage}/walls`, gm.token, { x1: 5.5 * GRID, y1: 0, x2: 5.5 * GRID, y2: 12 * GRID, type: 'door', isDoorOpen: false, isDoorLocked: false });
check('A closed door between them: gone', await agrees() && !screen.has(far.id));
await must('PUT', `/map/stage/${stage}/walls/${wall.id}`, gm.token, { ...wall, isDoorOpen: true });
check('Door opened: back', await agrees() && screen.has(far.id));
await must('DELETE', `/map/stage/${stage}/walls/${wall.id}`, gm.token);

// The player's own step hides it: kept for a moment, for a screen ahead of the server.
await agrees();
await move(player, heroToken(), 2, 18);
await sleep(300);
check('Hidden by the player\'s own step: still there for a moment', screen.has(far.id));
await move(player, heroToken(), 2, 4);
await sleep(300);
check('Seen again at once: it never left', screen.has(far.id) && await agrees());
await move(player, heroToken(), 2, 18);
await sleep(200);
const strayed = strays;
await put(gm, far, 7, 4);
await sleep(300);
check('It moves meanwhile: gone, its new place not sent', !screen.has(far.id) && strays === strayed);
await move(player, heroToken(), 2, 4);
check('Back in sight: where it is now', await agrees() && screen.get(far.id)?.positionX === 7 * GRID);
await move(player, heroToken(), 2, 18);
await sleep(200);
check('REST meanwhile: only the tokens in sight', (await must('GET', `/token/all/stage/${stage}`, player.token)).every((t) => t.id !== far.id));
await sleep(200);
check('...and the screen lets go of it', !screen.has(far.id));
await move(player, heroToken(), 2, 4);
await agrees();
await move(player, heroToken(), 2, 18);
check('Kept no longer than that', await settled() && !screen.has(far.id));
await move(player, heroToken(), 2, 4);
await agrees();

// Another level: its player gets the move, tokens of the others only leave or arrive.
const bySomeoneElse = await must('GET', `/token/all/character/${goblin}?campaignId=${camp.id}`, player.token);
check('REST by character: only the ones in sight', bySomeoneElse.length === goblins().length, `${bySomeoneElse.length}`);

// ---------- random changes ----------
const seed = Number(process.env.SEED ?? Date.now() % 1e6);
let state = seed;
const rnd = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const cell = () => Math.floor(rnd() * CELLS);
const lamp = await character('Lanterne', null, { lightEnabled: true, lightRangeMeters: 4, lightVisibilityRange: 3 });
const pet = await character('Familier', player.user.id, { visionEnabled: true, visionRangeMeters: 3, visionAngleDeg: 360 });
for (let i = 0; i < 12; i++) await place(pick([goblin, goblin, lamp, friend]), cell(), cell());
await place(pet, 12, 12);
const point = () => ({ x: cell() * GRID, y: cell() * GRID });
const newWall = async () => {
  const a = point(), b = point();
  await must('POST', `/map/stage/${stage}/walls`, gm.token, { x1: a.x, y1: a.y, x2: b.x, y2: b.y, type: pick(['solid', 'solid', 'door', 'window', 'invisible']), isDoorOpen: false, isDoorLocked: false });
};
for (let i = 0; i < 10; i++) await newWall();
const walls = () => must('GET', `/map/stage/${stage}/walls`, gm.token);
const ops = {
  'player moves': async () => move(player, pick((await gmTokens()).filter((t) => t.character.owner?.id === player.user.id)), cell(), cell()),
  'monster moves': async () => move(gm, pick(await gmTokens()), cell(), cell()),
  door: async () => { const d = pick((await walls()).filter((w) => w.type === 'door')); if (d) await must('PUT', `/map/stage/${stage}/walls/${d.id}`, gm.token, { ...d, isDoorOpen: !d.isDoorOpen }); },
  'new wall': newWall,
  'wall removed': async () => { const w = pick(await walls()); if (w) await must('DELETE', `/map/stage/${stage}/walls/${w.id}`, gm.token); },
  'new token': async () => place(pick([goblin, lamp]), cell(), cell()),
  'token removed': async () => { const t = pick((await gmTokens()).filter((x) => !x.character.owner)); if (t) await must('DELETE', `/token/${t.id}`, gm.token); },
  vision: async () => configure(pick([hero, pet]), { visionEnabled: rnd() > 0.15, visionRangeMeters: 1 + Math.floor(rnd() * 9) }),
  light: async () => configure(lamp, { lightEnabled: rnd() > 0.3, lightVisibilityRange: Math.floor(rnd() * 5) }),
};
const names = Object.keys(ops);
let wrong = null, sizes = [];
for (let i = 0; i < 90 && !wrong; i++) {
  const op = i < names.length ? names[i] : pick([...names, 'player moves', 'monster moves', 'player moves', 'door']);
  await ops[op]();
  if (!(await agrees())) wrong = `${op} (step ${i}, seed ${seed}): screen ${screen.size}, expected ${(await expected()).length}`;
  sizes.push(screen.size);
}
check('90 random changes: the screen always has the tokens in sight, no more, no less', !wrong, wrong ?? `seed ${seed}, ${Math.min(...sizes)} to ${Math.max(...sizes)} of ${(await gmTokens()).length} tokens`);
check('No move received for a token the screen does not have', strays === before, `${strays - before}`);
check('Once settled: exactly the tokens in sight', await settled());
const rest = await must('GET', `/token/all/stage/${stage}`, player.token);
check('REST at the end: the same list', shape(rest) === shape(screen.values()));
await conn.invoke('RequestStageSnapshot', stage);
await sleep(200);
check('Snapshot asked again: the same list', shape(rest) === shape(screen.values()));

// ---------- several moves at once ----------
const mover = heroToken();
await Promise.all(Array.from({ length: 12 }, (_, i) => move(i % 2 ? gm : player, i % 2 ? pick([...screen.values()].filter((t) => !t.character.owner)) ?? mover : mover, cell(), cell())));
check('12 moves at once: the screen still agrees', await settled());

// ---------- another level ----------
const portal = await must('POST', `/map/stage/${stage}/portals`, gm.token, { name: 'P', targetStageId: stage2, posX: 100, posY: 100, targetX: 300, targetY: 300, radius: 50 });
const through = (t) => must('POST', `/map/stage/${stage}/portals/${portal.id}/traverse`, gm.token, { tokenId: t.id });
const monster = (await gmTokens()).find((t) => !t.character.owner);
await through(monster);
check('A monster takes a portal: it leaves the screen, nobody says where it went', await agrees() && !screen.has(monster.id) && !other.some((e) => e[0] === 'TokenMovedToStage'));
await through((await gmTokens()).find((t) => t.character.id === friend));
await sleep(200);
check('Nor for another player\'s token', !other.some((e) => e[0] === 'TokenMovedToStage'));
await through(mover);
await sleep(200);
check('Their own token takes it: its player is told, to follow it', other.some((e) => e[0] === 'TokenMovedToStage' && e[3] === stage2 && e[4].id === mover.id));

await conn.invoke('LeaveStage', stage);
const left = screen.size;
await move(gm, (await gmTokens()).find((t) => !t.character.owner), 1, 1);
await sleep(200);
check('Level left: nothing more is received', strays === before && screen.size === left);

await conn.stop();
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
