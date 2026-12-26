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
const typeId = (await must('POST', '/characterType', gm.token, { name: `Gobelin-${Date.now()}` })).id;

const goblin = (await must('POST', '/character', gm.token, { name: 'Gobelin', type: { id: typeId }, campaign: { id: camp.id } }, GM_CLIENT)).dto;
const pc = (await must('POST', '/character', gm.token, { name: 'PC', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } }, GM_CLIENT)).dto;
await must('PUT', `/character/${goblin.id}/sheet`, gm.token, { pvCurrent: 15 }, GM_CLIENT);

// Player socket in the stage: it must see per-token sheet changes.
const conn = new signalR.HubConnectionBuilder()
  .withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => player.token })
  .configureLogging(signalR.LogLevel.None).build();
const sheetEvents = [];
conn.on('TokenSheetUpdated', (sid, tokenId, sheetData, origin, publicSheet) => sheetEvents.push({ sid, tokenId, sheetData, origin, publicSheet }));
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
check('Unlink: realtime event sent (no origin, applies to author too)', sheetEvents.some((e) => e.tokenId === g0.id && e.sheetData === null && e.publicSheet?.defense > 0 && e.origin === ''));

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
check('Realtime: player receives TokenSheetUpdated', sheetEvents.some((e) => e.tokenId === g1.id && e.sheetData === null && e.publicSheet?.defense > 0 && e.origin === GM_CLIENT));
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
check('Spawn: tokens laid out on whole cells around the clicked one',
  spawnedList.map((t) => `${t.positionX},${t.positionY}`).sort().join(' ') === '500,500 500,550 550,500');
await updateCharacter(goblin, { tokensShareSheet: true });

// ---------- snapshot carries token sheets ----------
await updateCharacter(goblin, { tokensShareSheet: false });
const snap = await new Promise((resolve) => {
  conn.on('StageSnapshot', (...args) => resolve(args));
  void conn.invoke('RequestStageSnapshot', stageId);
  setTimeout(() => resolve(null), 3000);
});
const snapTokens = snap?.[1]?.tokens ?? [];
check('Stage snapshot: the player gets the public numbers of a token, not its sheet',
  snapTokens.some((t) => t.character?.id === goblin.id && !t.sheetData && t.publicSheet?.defense > 0) && snapTokens.some((t) => t.character?.id === pc.id));

// ---------- map export -> import round trip (import runs in one transaction) ----------
await must('PUT', `/map/stage/${stageId}/weather`, gm.token, { weatherType: 'none', weatherIntensity: 0.5, windAngle: null, cloudDensity: 0.7, cloudSpeed: 0.2 });
await must('POST', `/map/stage/${stageId}/lights`, gm.token, { mapStageId: stageId, positionX: 5, positionY: 5, colorHex: '#ffaa00', rangeMeters: 4, attenuationMeters: 0, intensity: 1, animation: 'ghost', animationSpeed: 0.3, animationIntensity: 0.9, isActive: true });
const exportRes = await fetch(`${BASE}/campaign/${camp.id}/maps/export`, { headers: { Authorization: `Bearer ${gm.token}` } });
check('Export: ZIP returned', exportRes.status === 200);
const form = new FormData();
form.append('file', new Blob([await exportRes.arrayBuffer()], { type: 'application/zip' }), 'maps.zip');
const importRes = await fetch(`${BASE}/campaign/${camp.id}/maps/import`, { method: 'POST', headers: { Authorization: `Bearer ${gm.token}` }, body: form });
const imported = await importRes.json().catch(() => null);
check('Import: maps re-created', importRes.status === 200 && (imported?.mapsImported ?? imported?.MapsImported) >= 1, `status ${importRes.status}`);
const mapsAfter = await must('GET', `/map/${camp.id}/all`, gm.token);
check('Import: campaign now has the imported map too', mapsAfter.length >= 2);
const cloudy = mapsAfter.flatMap((m) => m.stages ?? []).filter((s) => Math.abs(s.cloudDensity - 0.7) < 1e-6 && Math.abs(s.cloudSpeed - 0.2) < 1e-6);
check('Import: level clouds kept', cloudy.length >= 2, `${cloudy.length} cloudy levels`);
let ghosts = 0;
for (const s of mapsAfter.flatMap((m) => m.stages ?? [])) {
  ghosts += (await must('GET', `/map/stage/${s.id}/lights`, gm.token))
    .filter((l) => l.animation === 'ghost' && Math.abs(l.animationSpeed - 0.3) < 1e-6 && Math.abs(l.animationIntensity - 0.9) < 1e-6).length;
}
check('Import: light animation speed / strength kept', ghosts >= 2, `${ghosts} ghost lights`);
const badForm = new FormData();
badForm.append('file', new Blob([new Uint8Array([1, 2, 3])], { type: 'application/zip' }), 'bad.zip');
const badRes = await fetch(`${BASE}/campaign/${camp.id}/maps/import`, { method: 'POST', headers: { Authorization: `Bearer ${gm.token}` }, body: badForm });
check('Import: corrupt archive refused (400) without creating maps', badRes.status === 400 && (await must('GET', `/map/${camp.id}/all`, gm.token)).length === mapsAfter.length, `status ${badRes.status}`);

// ---------- combat: server-rolled initiative, automatic mode, numbered names, default HP ----------
{
  const C = `/campaign/${camp.id}/combat`;
  // initiativeMode "auto" (default): the players' tokens on the fight's level join at start.
  const fight = await must('POST', C, gm.token, { mapStageId: stageId });
  const pcPart = fight.participants.find((p) => p.tokenId === pcToken.id);
  check('Combat auto: player token joined at start, NPC tokens did not', !!pcPart && !fight.participants.some((p) => p.characterId === goblin.id));
  check('Combat: never-saved sheet read with the system defaults (20/20)', pcPart?.currentHp === 20 && pcPart?.maxHp === 20, JSON.stringify(pcPart));
  check('Combat: player initiative rolled by the server (d20 + 0)', pcPart?.initiative >= 1 && pcPart?.initiative <= 20, String(pcPart?.initiative));
  const gobs = await goblinTokens();
  const target = gobs[gobs.length - 1];
  const res = await must('POST', `${C}/${fight.id}/join`, gm.token, { tokenId: target.id, initiative: 999 });
  const gp = res.session.participants.find((p) => p.tokenId === target.id);
  check('Combat join: initiative sent by the client ignored, roll returned', gp.initiative !== 999 && res.roll.total === gp.initiative && res.roll.die === 20, JSON.stringify(res.roll));
  const n = gobs.map((t) => t.id).sort().indexOf(target.id) + 1;
  check('Combat join: name numbered like the map', gobs.length > 1 && gp.name === `Gobelin ${n}`, gp.name);
  const hit = await must('POST', `${C}/${fight.id}/hp`, gm.token, { participantIds: [pcPart.id], amount: 3, kind: 'damage' });
  check('Combat damage on a never-saved sheet: 20 -> 17', hit.participants.find((p) => p.id === pcPart.id)?.currentHp === 17);
  const logs = (await must('GET', `/chat/campaign/${camp.id}`, player.token)).map((m) => m.content ?? '');
  check('Initiative log: player roll public, NPC roll kept from players',
    logs.some((c) => c.startsWith('Initiative de PC : ')) && !logs.some((c) => c.startsWith(`Initiative de ${gp.name} `)), JSON.stringify(logs.filter((c) => c.startsWith('Initiative'))));
  await must('DELETE', `${C}/${fight.id}`, gm.token);
}

// ---------- per-token inventory (Character.TokensShareInventory / InventoryItem.TokenId) ----------
{
  const bandit = (await must('POST', '/character', gm.token, { name: 'Bandit', type: { id: typeId }, campaign: { id: camp.id } }, GM_CLIENT)).dto;
  const INV = `/character/${bandit.id}/inventory`;
  const inv = async (tokenId) => (await must('GET', `${INV}${tokenId ? `?tokenId=${tokenId}` : ''}`, gm.token)).map((i) => `${i.name}x${i.quantity}`).join(',');
  await must('POST', INV, gm.token, { name: 'Dague', quantity: 2 });
  await must('PUT', '/character', gm.token, { ...bandit, type: { id: typeId }, tokensShareInventory: false });
  check('Inventory: character carries tokensShareInventory', ((x) => (x.dto ?? x).tokensShareInventory === false)(await must('GET', `/character/${bandit.id}`, gm.token)));
  await must('POST', `/token/${bandit.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  await must('POST', `/token/${bandit.id}/${stageId}`, gm.token, { positionX: 50, positionY: 0, rotation: 0 });
  const [b1, b2] = (await stageTokens()).filter((t) => t.character?.id === bandit.id);
  check('Inventory: each new token gets a copy of the character’s', (await inv(b1.id)) === 'Daguex2' && (await inv(b2.id)) === 'Daguex2');
  await must('POST', `${INV}?tokenId=${b1.id}`, gm.token, { name: 'Corde', quantity: 1 });
  check('Inventory: an item added to one token stays there', (await inv(b1.id)) === 'Daguex2,Cordex1' && (await inv(b2.id)) === 'Daguex2' && (await inv(null)) === 'Daguex2');
  check('Inventory: token of another character refused (400)', (await http('GET', `${INV}?tokenId=${pcToken.id}`, gm.token)).status === 400);
  const dague1 = (await must('GET', `${INV}?tokenId=${b1.id}`, gm.token)).find((i) => i.name === 'Dague');
  check('Give: more than held refused (400)', (await http('POST', `${INV}/${dague1.id}/give`, gm.token, { targetCharacterId: bandit.id, targetTokenId: b2.id, quantity: 3 })).status === 400);
  check('Give: to the same inventory refused (400)', (await http('POST', `${INV}/${dague1.id}/give`, gm.token, { targetCharacterId: bandit.id, targetTokenId: b1.id })).status === 400);
  await must('POST', `${INV}/${dague1.id}/give`, gm.token, { targetCharacterId: bandit.id, targetTokenId: b2.id, quantity: 1 });
  check('Give: part of a stack, token to token, joins the identical item', (await inv(b1.id)) === 'Daguex1,Cordex1' && (await inv(b2.id)) === 'Daguex3');
  const corde = (await must('GET', `${INV}?tokenId=${b1.id}`, gm.token)).find((i) => i.name === 'Corde');
  await must('POST', `${INV}/${corde.id}/give`, gm.token, { targetCharacterId: pc.id, targetTokenId: pcToken.id });
  check('Give: to a token of a shared inventory lands in its character’s',
    (await must('GET', `/character/${pc.id}/inventory`, player.token)).some((i) => i.name === 'Corde' && i.tokenId == null) && (await inv(b1.id)) === 'Daguex1');
  await must('PUT', '/character', gm.token, { ...bandit, type: { id: typeId }, tokensShareInventory: true });
  check('Shared again: token items merged into the character’s (quantities added)', (await inv(null)) === 'Daguex6' && (await inv(b1.id)) === 'Daguex6');
  await must('PUT', '/character', gm.token, { ...bandit, type: { id: typeId }, tokensShareInventory: false });
  check('Separate again: placed tokens get a copy', (await inv(b1.id)) === 'Daguex6' && (await inv(b2.id)) === 'Daguex6');
}

await conn.stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
