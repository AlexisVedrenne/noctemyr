// End-to-end check of characters shared across the campaigns of a world
// (CampaignCharacter, documents/feature-personnages-partages.md).
//
// Same setup as access-control.mjs (throwaway database, backend on :5099). It can run on an
// empty database or after the other suites: it bootstraps the SuperAdmin only if needed and
// uses its own pseudos. Never point it at real data.
//
//   node tests/integration/shared-characters.mjs        # from the repo root
//
// Exit code 0 = all checks passed.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const signalR = require('@microsoft/signalr');

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const CLIENT = 'sc-client';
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
const st = async (...a) => (await http(...a)).status;
const pv = (sheetJson) => (sheetJson ? JSON.parse(sheetJson).pvCurrent : undefined);

// ---------- setup ----------
const boot = await http('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
if (boot.status >= 300 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status}`);
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
const PLAYER_ROLE = [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }];
const ADMIN_ROLE = [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }];
for (const [p, roles] of [['sc-owner', ADMIN_ROLE], ['sc-gm2', ADMIN_ROLE], ['sc-player', PLAYER_ROLE]]) {
  await must('POST', '/auth/register', admin.token, { pseudo: p, password: PWD, email: `${p}@test.local`, firstName: p, lastName: p, roles });
}
const owner = await must('POST', '/auth/login', null, { pseudo: 'sc-owner', password: PWD });
const gm2 = await must('POST', '/auth/login', null, { pseudo: 'sc-gm2', password: PWD });
const player = await must('POST', '/auth/login', null, { pseudo: 'sc-player', password: PWD });

const world = await must('POST', '/world', owner.token, { name: 'SCW', description: 'd', owner: { id: owner.user.id } });
const newCampaign = (name, key, w = world, who = owner) =>
  must('POST', '/campaign', who.token, { name, description: 'd', world: { id: w.id }, worldId: w.id, tags: '', gameSystemKey: key });
const A = await newCampaign('SC-A', 'simple-jdr');
const B = await newCampaign('SC-B', 'simple-jdr');
const C = await newCampaign('SC-C', 'vestigia');
const world2 = await must('POST', '/world', gm2.token, { name: 'SCW2', description: 'd', owner: { id: gm2.user.id } });
const D = await newCampaign('SC-D', 'simple-jdr', world2, gm2);
// gm2 runs B only (not A); the player is in A only.
await must('POST', '/campaign/player', owner.token, { idCampaign: B.id, idPlayer: gm2.user.id, role: 'GameMaster' });
await must('POST', '/campaign/player', owner.token, { idCampaign: A.id, idPlayer: player.user.id, role: 'Player' });
for (const c of [A, B]) {
  await must('PUT', `/campaign/${c.id}/status`, owner.token, { status: 'Active' });
  await must('PUT', `/campaign/${c.id}/settings`, owner.token, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true } });
}
const stageOf = async (c) => {
  await must('POST', '/map', owner.token, { name: `M-${c.name}`, description: 'd', gridSize: 50, showGrid: true, campaign: { id: c.id } });
  return (await must('GET', `/map/${c.id}/all`, owner.token))[0].stages[0].id;
};
const stageA = await stageOf(A);
const stageB = await stageOf(B);
// The world owner's type: a campaign uses the types of its world's owner.
const typeId = (await must('POST', '/characterType', owner.token, { name: `SC-${Date.now()}` })).id;
const create = async (name, c, extra = {}) =>
  (await must('POST', '/character', owner.token, { name, type: { id: typeId }, campaign: { id: c.id }, ...extra }, CLIENT)).dto;
const hero = await create('Hero', A, { owner: { id: player.user.id } });
const npcA = await create('NpcA', A);
await must('PUT', `/character/${hero.id}/sheet?campaignId=${A.id}`, owner.token, { pvCurrent: 8 }, CLIENT);
const list = async (c, who = owner) => must('GET', `/character/all/campaign/${c.id}`, who.token);
const inList = async (c, id, who = owner) => (await list(c, who)).find((x) => x.id === id);

// ---------- candidates and refusals ----------
const gm2Available = await must('GET', `/character/campaign/${B.id}/available`, gm2.token);
check('Available: GM of B only sees no character of A (another GM\'s campaign)', !gm2Available.some((x) => x.id === hero.id || x.id === npcA.id));
check('Add: GM of B cannot add a character of A he does not run (404)', (await st('POST', `/character/${hero.id}/campaign/${B.id}`, gm2.token, {})) === 404);
const ownerAvailable = await must('GET', `/character/campaign/${B.id}/available`, owner.token);
const heroCand = ownerAvailable.find((x) => x.id === hero.id);
check('Available: world owner sees the characters of A', !!heroCand && ownerAvailable.some((x) => x.id === npcA.id));
check('Available: same system, owner not a member of B', heroCand?.sameGameSystem === true && heroCand?.ownerIsMember === false, JSON.stringify(heroCand));
check('Available for C (other system): marked incompatible', (await must('GET', `/character/campaign/${C.id}/available`, owner.token)).find((x) => x.id === hero.id)?.sameGameSystem === false);
check('Add to a campaign of another system: 400', (await st('POST', `/character/${hero.id}/campaign/${C.id}`, owner.token, {})) === 400);
check('Add to a campaign of another world: refused', [400, 403, 404].includes(await st('POST', `/character/${hero.id}/campaign/${D.id}`, owner.token, {})));
check('Player cannot add a character: 403', (await st('POST', `/character/${hero.id}/campaign/${B.id}`, player.token, {})) === 403);

// ---------- add with the owner as a player ----------
const conn = new signalR.HubConnectionBuilder()
  .withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => player.token })
  .configureLogging(signalR.LogLevel.None).build();
const updates = [];
const deletes = [];
conn.on('CharacterUpdated', (cid, payload) => updates.push({ cid, payload }));
conn.on('CharacterDeleted', (cid, id) => deletes.push({ cid, id }));
await conn.start();
await conn.invoke('JoinCampaign', A.id);

const added = await http('POST', `/character/${hero.id}/campaign/${B.id}`, owner.token, { addOwnerAsPlayer: true }, CLIENT);
check('Add hero to B (with its player): 200', added.status === 200, JSON.stringify(added.data));
check('Add again: 409', (await st('POST', `/character/${hero.id}/campaign/${B.id}`, owner.token, {})) === 409);
check('Its player became a member of B', (await st('GET', `/character/all/campaign/${B.id}`, player.token)) === 200);
await conn.invoke('JoinCampaign', B.id);
const heroInB = await inList(B, hero.id, gm2);
check('B lists hero, synced, with both campaigns', heroInB?.isSynced === true && heroInB?.campaigns?.length === 2
  && heroInB.campaigns[0].id === A.id && heroInB.campaigns[0].isOrigin === true, JSON.stringify(heroInB?.campaigns));
check('B sees the shared sheet', pv(heroInB?.sheetData) === 8);

// ---------- one sheet, every campaign ----------
updates.length = 0;
await must('PUT', `/character/${hero.id}/sheet?campaignId=${B.id}`, gm2.token, { pvCurrent: 6 }, CLIENT);
check('GM of B edits the sheet: A sees it', pv((await inList(A, hero.id)).sheetData) === 6);
await sleep(400);
const updatedIn = new Set(updates.filter((u) => u.payload?.id === hero.id).map((u) => u.cid));
check('CharacterUpdated reaches A and B', updatedIn.has(A.id) && updatedIn.has(B.id), JSON.stringify([...updatedIn]));
check('GM of B cannot edit from A (no campaignId = origin): 403', (await st('PUT', `/character/${hero.id}/sheet`, gm2.token, { pvCurrent: 5 })) === 403);
check('Campaign the character is not in: 400', (await st('GET', `/character/${hero.id}?campaignId=${C.id}`, owner.token)) === 400);

// Actors folder: each campaign has its own.
const folderB = (await must('POST', '/character/folders', gm2.token, { campaignId: B.id, name: 'Allies' })).dto;
await must('PUT', `/character?campaignId=${B.id}`, gm2.token, { ...heroInB, type: { id: typeId }, folderId: folderB.id }, CLIENT);
check('Folder set from B: B has it', (await inList(B, hero.id, gm2)).folderId === folderB.id);
check('Folder set from B: A keeps its own (none)', (await inList(A, hero.id)).folderId == null);
check('GM of B configures without campaignId (origin): 403', (await st('PUT', '/character', gm2.token, { ...heroInB, type: { id: typeId } })) === 403);

// Created straight into an Actors folder ("New character here"); a folder of another campaign is refused.
const scout = (await must('POST', '/character', owner.token, { name: 'Scout', type: { id: typeId }, campaign: { id: B.id }, folderId: folderB.id }, CLIENT)).dto;
check('Create in a folder: the character is in it', (await inList(B, scout.id, gm2)).folderId === folderB.id);
check('Create with a folder of another campaign: 404',
  (await st('POST', '/character', owner.token, { name: 'Lost', type: { id: typeId }, campaign: { id: A.id }, folderId: folderB.id })) === 404);
await must('DELETE', `/character/${scout.id}`, owner.token, undefined, CLIENT);

// Tokens stay per campaign.
await must('POST', `/token/${hero.id}/${stageB}`, gm2.token, { positionX: 0, positionY: 0, rotation: 0 }, CLIENT);
await must('POST', `/token/${hero.id}/${stageA}`, owner.token, { positionX: 0, positionY: 0, rotation: 0 }, CLIENT);
const tokensIn = async (c) => must('GET', `/token/all/character/${hero.id}?campaignId=${c.id}`, owner.token);
check('Token list of a character: only this campaign\'s (A)', (await tokensIn(A)).length === 1);
check('Token list of a character: only this campaign\'s (B)', (await tokensIn(B)).length === 1);

// The campaign of the action decides: A paused, B active.
await must('PUT', `/campaign/${A.id}/status`, owner.token, { status: 'Paused' });
check('Player, sheet from paused A: 403', (await st('PUT', `/character/${hero.id}/sheet?campaignId=${A.id}`, player.token, { pvCurrent: 5 })) === 403);
check('Player, sheet from active B: 200', (await st('PUT', `/character/${hero.id}/sheet?campaignId=${B.id}`, player.token, { pvCurrent: 5 })) === 200);
await must('PUT', `/campaign/${A.id}/status`, owner.token, { status: 'Active' });

// Media of the character: open to the GM of any of its campaigns.
check('GM of B adds a media folder to hero: 200', (await st('POST', '/media/folder', gm2.token, { entityId: hero.id, entityType: 'Character', name: 'Hero pics' })) === 200);
check('GM of B reads hero\'s media folders: 200', (await st('GET', `/media/folder/Character/${hero.id}`, gm2.token)) === 200);
check('GM of B, character of A not shared with B: media folder refused', (await st('POST', '/media/folder', gm2.token, { entityId: npcA.id, entityType: 'Character', name: 'x' })) === 403);

// ---------- sync off in B ----------
check('Sync on the origin campaign: 400', (await st('PUT', `/character/${hero.id}/sync?campaignId=${A.id}`, owner.token, { isSynced: false })) === 400);
check('Player cannot change the sync: 403', (await st('PUT', `/character/${hero.id}/sync?campaignId=${B.id}`, player.token, { isSynced: false })) === 403);
await must('POST', `/character/${hero.id}/inventory?campaignId=${A.id}`, owner.token, { name: 'Corde', quantity: 1 }, CLIENT);
const off = await must('PUT', `/character/${hero.id}/sync?campaignId=${B.id}`, gm2.token, { isSynced: false }, CLIENT);
check('Sync off in B: isSynced false', off.isSynced === false);
const inv = async (c, who = owner) => must('GET', `/character/${hero.id}/inventory?campaignId=${c.id}`, who.token);
check('Sync off: B starts from a copy of the inventory', (await inv(B, gm2)).some((i) => i.name === 'Corde'));
await must('PUT', `/character/${hero.id}/sheet?campaignId=${B.id}`, gm2.token, { pvCurrent: 2 }, CLIENT);
check('Unsynced: sheet edited in B, A keeps its own', pv((await inList(A, hero.id)).sheetData) === 5 && pv((await inList(B, hero.id, gm2)).sheetData) === 2);
const heroB2 = await inList(B, hero.id, gm2);
await must('PUT', `/character?campaignId=${B.id}`, gm2.token, { ...heroB2, type: { id: typeId }, visionEnabled: true, visionRangeMeters: 99, name: 'Hero Renamed' }, CLIENT);
const heroA2 = await inList(A, hero.id);
check('Unsynced: vision set in B does not reach A', heroA2.visionRangeMeters !== 99 && (await inList(B, hero.id, gm2)).visionRangeMeters === 99);
check('Unsynced: the name stays common (A sees the new name)', heroA2.name === 'Hero Renamed');
const stageTok = async (sid) => (await must('GET', `/token/all/stage/${sid}`, owner.token)).find((t) => t.character?.id === hero.id);
check('Unsynced: B\'s token shows B\'s vision, A\'s token A\'s', (await stageTok(stageB))?.character?.visionRangeMeters === 99
  && (await stageTok(stageA))?.character?.visionRangeMeters !== 99);
await must('POST', `/character/${hero.id}/inventory?campaignId=${B.id}`, gm2.token, { name: 'Torche', quantity: 2 }, CLIENT);
check('Unsynced: item added in B is not in A', !(await inv(A)).some((i) => i.name === 'Torche') && (await inv(B, gm2)).some((i) => i.name === 'Torche'));
const cordeA = (await inv(A)).find((i) => i.name === 'Corde');
check('Unsynced: B cannot edit A\'s item (404)', (await st('DELETE', `/character/${hero.id}/inventory/${cordeA.id}?campaignId=${B.id}`, gm2.token)) === 404);

// ---------- sync back on ----------
await must('PUT', `/character/${hero.id}/sync?campaignId=${B.id}`, gm2.token, { isSynced: true }, CLIENT);
const heroB3 = await inList(B, hero.id, gm2);
check('Re-synced: B reads the shared sheet and vision again', pv(heroB3.sheetData) === 5 && heroB3.visionRangeMeters !== 99 && heroB3.isSynced === true);
check('Re-synced: B\'s own items are dropped', !(await inv(B, gm2)).some((i) => i.name === 'Torche') && (await inv(B, gm2)).some((i) => i.name === 'Corde'));

// ---------- remove from a campaign ----------
check('Remove from its only campaign refused (C): 400', (await st('DELETE', `/character/${npcA.id}/campaign/${C.id}`, owner.token)) === 400);
deletes.length = 0;
check('GM of B removes hero from B: 200', (await st('DELETE', `/character/${hero.id}/campaign/${B.id}`, gm2.token, undefined, CLIENT)) === 200);
check('Removed: not listed in B, still in A', !(await inList(B, hero.id, gm2)) && !!(await inList(A, hero.id)));
check('Removed: its tokens of B are gone, A\'s stay', !(await stageTok(stageB)) && !!(await stageTok(stageA)));
await sleep(300);
check('CharacterDeleted sent to B only', deletes.some((d) => d.cid === B.id && d.id === hero.id) && !deletes.some((d) => d.cid === A.id));

// ---------- remove from the origin: rehomed ----------
await must('POST', `/character/${hero.id}/campaign/${B.id}`, owner.token, {}, CLIENT);
check('Remove hero from its origin A: 200', (await st('DELETE', `/character/${hero.id}/campaign/${A.id}`, owner.token, undefined, CLIENT)) === 200);
const rehomed = await must('GET', `/character/${hero.id}?campaignId=${B.id}`, gm2.token);
check('Rehomed: origin is now B, sheet kept', rehomed.campaigns?.length === 1 && rehomed.campaigns[0].id === B.id && rehomed.campaigns[0].isOrigin === true && pv(rehomed.sheetData) === 5,
  JSON.stringify(rehomed.campaigns));
check('Rehomed: the GM of B now runs its origin (plain lookup works)', (await st('GET', `/character/${hero.id}`, gm2.token)) === 200);
check('Rehomed: its items followed', (await inv(B, gm2)).some((i) => i.name === 'Corde'));

// ---------- delete everywhere: GM of the origin only ----------
await must('POST', `/character/${npcA.id}/campaign/${B.id}`, owner.token, {}, CLIENT);
check('GM of B deletes a character of origin A: 403', (await st('DELETE', `/character/${npcA.id}`, gm2.token)) === 403);
deletes.length = 0;
check('GM of the origin deletes it everywhere: 200', (await st('DELETE', `/character/${npcA.id}`, owner.token, undefined, CLIENT)) === 200);
await sleep(300);
check('Deleted everywhere: gone from A and B, both told', !(await inList(A, npcA.id)) && !(await inList(B, npcA.id, gm2))
  && deletes.some((d) => d.cid === A.id) && deletes.some((d) => d.cid === B.id));

// ---------- removing a player ----------
await must('POST', `/character/${hero.id}/campaign/${A.id}`, owner.token, {}, CLIENT);
await must('DELETE', '/campaign/player', owner.token, { idCampaign: B.id, idPlayer: player.user.id });
check('Player removed from B, still in A: keeps the shared character', (await inList(A, hero.id)).owner?.id === player.user.id);
await must('DELETE', '/campaign/player', owner.token, { idCampaign: A.id, idPlayer: player.user.id });
check('Player in none of its campaigns: loses it', (await inList(A, hero.id)).owner == null);

// ---------- deleting a campaign: its shared characters move ----------
check('Delete campaign B (origin of hero): 200', (await st('DELETE', `/campaign/${B.id}`, owner.token)) === 200);
const survivor = await must('GET', `/character/${hero.id}`, owner.token);
check('Hero survives, origin moved to A', survivor.campaigns?.length === 1 && survivor.campaigns[0].id === A.id, JSON.stringify(survivor.campaigns));

await conn.stop();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
