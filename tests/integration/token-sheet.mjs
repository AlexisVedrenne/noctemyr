// End-to-end check of per-token sheets (Character.TokensShareSheet / Token.SheetData).
//
// Same setup as access-control.mjs (throwaway database, backend on :5099). It can run on an
// empty database or right after access-control.mjs: it bootstraps the SuperAdmin only if needed
// and uses its own pseudos. Never point it at real data.
//
//   node tests/integration/token-sheet.mjs        # from the repo root
//
// Exit code 0 = all checks passed.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const signalR = require('@microsoft/signalr');

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const GM_CLIENT = 'ts-gm-client';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(method, path, token, body, clientId) {
  for (;;) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(clientId ? { 'X-Client-Id': clientId } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 429) { console.log(`  (${path} rate limited, waiting 20s)`); await sleep(20000); continue; }
    let data = null;
    try { data = await res.json(); } catch { /* empty body */ }
    return { status: res.status, data };
  }
}
async function must(method, path, token, body, clientId) {
  const r = await http(method, path, token, body, clientId);
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
const pv = (sheetJson) => (sheetJson ? JSON.parse(sheetJson).pvCurrent : undefined);

// ---------- setup ----------
const boot = await http('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
if (boot.status >= 300 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status}`);
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
const PLAYER_ROLE = [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }];
const ADMIN_ROLE = [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }];
for (const [p, roles] of [['ts-gm', ADMIN_ROLE], ['ts-player', PLAYER_ROLE]]) {
  await must('POST', '/auth/register', admin.token, { pseudo: p, password: PWD, email: `${p}@test.local`, firstName: p, lastName: p, roles });
}
const gm = await must('POST', '/auth/login', null, { pseudo: 'ts-gm', password: PWD });
const player = await must('POST', '/auth/login', null, { pseudo: 'ts-player', password: PWD });

const world = await must('POST', '/world', gm.token, { name: 'TSW', description: 'd', owner: { id: gm.user.id } });
const camp = await must('POST', '/campaign', gm.token, { name: 'TSC', description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
await must('POST', '/map', gm.token, { name: 'TSM', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
const stageId = (await must('GET', `/map/${camp.id}/all`, gm.token))[0].stages[0].id;
const typeId = (await must('POST', '/characterType', admin.token, { name: `Gobelin-${Date.now()}` })).id;

const goblin = (await must('POST', '/character', gm.token, { name: 'Gobelin', type: { id: typeId }, campaign: { id: camp.id } }, GM_CLIENT)).dto;
const pc = (await must('POST', '/character', gm.token, { name: 'PC', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } }, GM_CLIENT)).dto;
await must('PUT', `/character/${goblin.id}/sheet`, gm.token, { pvCurrent: 15 }, GM_CLIENT);

// Player socket in the stage: it must see per-token sheet changes.
const conn = new signalR.HubConnectionBuilder()
  .withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => player.token })
  .configureLogging(signalR.LogLevel.None).build();
const sheetEvents = [];
conn.on('TokenSheetUpdated', (sid, tokenId, sheetData, origin) => sheetEvents.push({ sid, tokenId, sheetData, origin }));
await conn.start();
await conn.invoke('JoinCampaign', camp.id);
await conn.invoke('JoinStage', stageId);

const stageTokens = async () => must('GET', `/token/all/stage/${stageId}`, gm.token);
const goblinTokens = async () => (await stageTokens()).filter((t) => t.character?.id === goblin.id);
const updateCharacter = (c, extra) => must('PUT', '/character', gm.token, { ...c, type: { id: typeId }, ...extra }, GM_CLIENT);

// ---------- default: linked ----------
check('New character is linked by default', goblin.tokensShareSheet === true);
await must('POST', `/token/${goblin.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 }, GM_CLIENT);
let [g0] = await goblinTokens();
check('Linked: token has no own sheet', g0.sheetData == null);
const linkedRes = await must('PUT', `/character/${goblin.id}/sheet?tokenId=${g0.id}`, gm.token, { pvCurrent: 14 }, GM_CLIENT);
check('Linked: tokenId ignored, patch goes to character', linkedRes.tokenId == null && pv(linkedRes.sheetData) === 14);

// ---------- unlink: existing token gets a copy, new tokens get a copy ----------
sheetEvents.length = 0;
await updateCharacter(goblin, { tokensShareSheet: false });
await sleep(300);
[g0] = await goblinTokens();
check('Unlink: existing token receives a copy', pv(g0.sheetData) === 14);
check('Unlink: realtime event sent (no origin, applies to author too)', sheetEvents.some((e) => e.tokenId === g0.id && pv(e.sheetData) === 14 && e.origin === ''));

await must('POST', `/token/${goblin.id}/${stageId}`, gm.token, { positionX: 50, positionY: 0, rotation: 0 }, GM_CLIENT);
const gTokens = await goblinTokens();
const g1 = gTokens.find((t) => t.id !== g0.id);
check('Unlinked: new token gets its own copy', pv(g1?.sheetData) === 14);

// ---------- independent sheets ----------
sheetEvents.length = 0;
const r1 = await must('PUT', `/character/${goblin.id}/sheet?tokenId=${g1.id}`, gm.token, { pvCurrent: 3 }, GM_CLIENT);
check('Patch with tokenId hits the token', r1.tokenId === g1.id && pv(r1.sheetData) === 3);
await sleep(300);
const after = await goblinTokens();
check('Other token untouched', pv(after.find((t) => t.id === g0.id).sheetData) === 14);
check('Hit token persisted', pv(after.find((t) => t.id === g1.id).sheetData) === 3);
const goblinNow = await must('GET', `/character/${goblin.id}`, gm.token);
check('Character sheet untouched', pv((goblinNow.dto ?? goblinNow).sheetData) === 14);
check('Realtime: player receives TokenSheetUpdated', sheetEvents.some((e) => e.tokenId === g1.id && pv(e.sheetData) === 3 && e.origin === GM_CLIENT));
const rChar = await must('PUT', `/character/${goblin.id}/sheet`, gm.token, { pvCurrent: 20 }, GM_CLIENT);
check('Patch without tokenId still edits the character (model)', rChar.tokenId == null && pv(rChar.sheetData) === 20);
check('Model edit does not touch placed tokens', pv((await goblinTokens()).find((t) => t.id === g1.id).sheetData) === 3);

// ---------- access ----------
check('Player cannot edit goblin token sheet (403)', (await http('PUT', `/character/${goblin.id}/sheet?tokenId=${g1.id}`, player.token, { pvCurrent: 1 })).status === 403);
await must('POST', `/token/${pc.id}/${stageId}`, gm.token, { positionX: 100, positionY: 0, rotation: 0 }, GM_CLIENT);
const pcToken = (await stageTokens()).find((t) => t.character?.id === pc.id);
check('Token of another character refused (404)', (await http('PUT', `/character/${goblin.id}/sheet?tokenId=${pcToken.id}`, gm.token, { pvCurrent: 1 })).status === 404);

// ---------- old clients: field absent = unchanged ----------
const { tokensShareSheet: _omit, ...goblinWithoutFlag } = goblin;
await updateCharacter(goblinWithoutFlag, {});
check('PUT /character without the flag keeps it unlinked', pv((await goblinTokens()).find((t) => t.id === g1.id).sheetData) === 3);

// ---------- relink: token sheets dropped ----------
await updateCharacter(goblin, { tokensShareSheet: true });
const relinked = await goblinTokens();
check('Relink: every token back on the character sheet', relinked.every((t) => t.sheetData == null));

// ---------- encounter spawn: one copy per spawned token, saved together ----------
// (goblin is linked again at this point: unlink first)
await updateCharacter(goblin, { tokensShareSheet: false });
const tplRes = await must('POST', `/campaign/${camp.id}/encounter-templates`, gm.token, { name: 'Bande', entries: [{ characterId: goblin.id, offsetX: 0, offsetY: 0, count: 3 }] }, GM_CLIENT);
const tpl = tplRes.dto ?? tplRes;
const before = (await goblinTokens()).length;
const spawned = await must('POST', `/campaign/${camp.id}/encounter-templates/${tpl.id}/spawn`, gm.token, { stageId, originX: 500, originY: 500 }, GM_CLIENT);
const spawnedList = Array.isArray(spawned) ? spawned : (spawned.dto ?? spawned.tokens ?? []);
check('Spawn: 3 tokens created', spawnedList.length === 3 && (await goblinTokens()).length === before + 3);
check('Spawn: each spawned token has its own sheet copy', spawnedList.every((t) => pv(t.sheetData) === 20));
await updateCharacter(goblin, { tokensShareSheet: true });

// ---------- snapshot carries token sheets ----------
await updateCharacter(goblin, { tokensShareSheet: false });
const snap = await new Promise((resolve) => {
  conn.on('StageSnapshot', (...args) => resolve(args));
  void conn.invoke('RequestStageSnapshot', stageId);
  setTimeout(() => resolve(null), 3000);
});
const snapTokens = snap?.[1]?.tokens ?? [];
check('Stage snapshot includes token sheetData', snapTokens.some((t) => t.character?.id === goblin.id && pv(t.sheetData) === 20));

// ---------- map export -> import round trip (import runs in one transaction) ----------
const exportRes = await fetch(`${BASE}/campaign/${camp.id}/maps/export`, { headers: { Authorization: `Bearer ${gm.token}` } });
check('Export: ZIP returned', exportRes.status === 200);
const form = new FormData();
form.append('file', new Blob([await exportRes.arrayBuffer()], { type: 'application/zip' }), 'maps.zip');
const importRes = await fetch(`${BASE}/campaign/${camp.id}/maps/import`, { method: 'POST', headers: { Authorization: `Bearer ${gm.token}` }, body: form });
const imported = await importRes.json().catch(() => null);
check('Import: maps re-created', importRes.status === 200 && (imported?.mapsImported ?? imported?.MapsImported) >= 1, `status ${importRes.status}`);
const mapsAfter = await must('GET', `/map/${camp.id}/all`, gm.token);
check('Import: campaign now has the imported map too', mapsAfter.length >= 2);
const badForm = new FormData();
badForm.append('file', new Blob([new Uint8Array([1, 2, 3])], { type: 'application/zip' }), 'bad.zip');
const badRes = await fetch(`${BASE}/campaign/${camp.id}/maps/import`, { method: 'POST', headers: { Authorization: `Bearer ${gm.token}` }, body: badForm });
check('Import: corrupt archive refused (400) without creating maps', badRes.status === 400 && (await must('GET', `/map/${camp.id}/all`, gm.token)).length === mapsAfter.length, `status ${badRes.status}`);

await conn.stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
