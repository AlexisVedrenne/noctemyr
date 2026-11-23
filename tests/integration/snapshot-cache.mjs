// Stage snapshot cache: a snapshot must reflect token moves, character and sheet edits.
// Meaningful with the Redis cache on (ConnectionStrings__Redis); passes trivially without it.
// Run after token-sheet.mjs on the same throwaway DB: it reuses that test's ts-gm campaign.
//
//   node tests/integration/snapshot-cache.mjs        # from the repo root
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const signalR = require('@microsoft/signalr');
const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(method, path, token, body) {
  for (;;) {
    const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', 'X-Client-Id': 'redis-check', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 429) { await sleep(20000); continue; }
    let data = null; try { data = await res.json(); } catch { /* */ }
    if (res.status >= 300) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
    return data;
  }
}
let ok = true;
const check = (n, c) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) ok = false; };

const gm = await http('POST', '/auth/login', null, { pseudo: 'ts-gm', password: 'Test-Password-123!' });
const camps = await http('GET', '/campaign/all', gm.token);
const list = camps?.owned ?? [];
const camp = list.find((c) => c.name === 'TSC') ?? list[0];
// A stage that has tokens: token-sheet.mjs also imports maps, and the map order is not fixed.
let stageId = null;
for (const st of (await http('GET', `/map/${camp.id}/all`, gm.token)).flatMap((m) => m.stages ?? [])) {
  if ((await http('GET', `/token/all/stage/${st.id}`, gm.token)).length) { stageId = st.id; break; }
}
if (!stageId) throw new Error('No stage with tokens in the ts-gm campaign (run token-sheet.mjs first).');

const conn = new signalR.HubConnectionBuilder().withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => gm.token }).configureLogging(signalR.LogLevel.None).build();
await conn.start();
await conn.invoke('JoinStage', stageId);
const snapshot = () => new Promise((resolve) => {
  const h = (sid, payload) => { conn.off('StageSnapshot', h); resolve(payload.tokens); };
  conn.on('StageSnapshot', h);
  void conn.invoke('RequestStageSnapshot', stageId);
});

const first = await snapshot();               // fills the cache (Redis)
const tok = first[0];
await snapshot();                              // served from cache
await http('PUT', '/token', gm.token, { ...tok, positionX: tok.positionX + 333 });
check('Snapshot after move shows new position', (await snapshot()).find((t) => t.id === tok.id).positionX === tok.positionX + 333);

const ch = await http('GET', `/character/${tok.character.id}`, gm.token);
const chDto = ch.dto ?? ch;
await http('PUT', '/character', gm.token, { ...chDto, type: { id: (chDto.type ?? tok.character.type).id }, name: 'Renamed-by-redis-check' });
check('Snapshot after character edit shows new name', (await snapshot()).find((t) => t.id === tok.id).character.name === 'Renamed-by-redis-check');

// Without X-Client-Id (API client, script): the sheet change must still invalidate the cache.
await snapshot();
const sheetRes = await fetch(`${BASE}/character/${tok.character.id}/sheet${tok.character.tokensShareSheet === false ? `?tokenId=${tok.id}` : ''}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}` }, body: JSON.stringify({ pvCurrent: 4 }) });
const sheetOf = (t) => { try { return JSON.parse((t.character?.tokensShareSheet === false ? t.sheetData : t.character?.sheetData) ?? '{}').pvCurrent; } catch { return undefined; } };
check('Snapshot after sheet edit without X-Client-Id shows new sheet', sheetRes.status === 200 && sheetOf((await snapshot()).find((t) => t.id === tok.id)) === 4);
// Condition definitions: editing one must refresh the cached snapshot, deleting one must remove it from
// tokens and tell the stage (ConditionRemoved).
{
  const admin = await http('POST', '/auth/login', null, { pseudo: 'admin', password: 'Test-Password-123!' });
  const def = { key: `snap-cond-${Date.now().toString(36)}`, label: 'SnapCond', iconMdi: 'mdi-skull', color: '#ff0000', animationType: 'none', animationSpeed: 'normal', showAura: false, auraSize: 'small' };
  const created = await http('POST', '/admin/conditions', admin.token, def);
  await http('POST', `/token/${tok.id}/conditions`, gm.token, { conditionDefinitionId: created.id });
  const colourOf = (toks) => toks.find((t) => t.id === tok.id).conditions.find((c) => c.conditionDefinition?.id === created.id)?.conditionDefinition?.color;
  await snapshot(); await snapshot();
  let saved = null;
  const onSaved = (d) => { if (d?.id === created.id) saved = d; };
  conn.on('ConditionDefinitionSaved', onSaved);
  await http('PUT', `/admin/conditions/${created.id}`, admin.token, { ...def, color: '#00ff00' });
  await sleep(500);
  conn.off('ConditionDefinitionSaved', onSaved);
  check('Condition definition edit sent live (ConditionDefinitionSaved)', saved?.color === '#00ff00');
  check('Snapshot after condition definition edit shows new colour', colourOf(await snapshot()) === '#00ff00');
  let removed = 0;
  const onRemoved = (sid, tid) => { if (tid === tok.id) removed++; };
  let deletedId = null;
  const onDeleted = (id) => { deletedId = id; };
  conn.on('ConditionRemoved', onRemoved);
  conn.on('ConditionDefinitionDeleted', onDeleted);
  await fetch(`${BASE}/admin/conditions/${created.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${admin.token}` } });
  await sleep(500);
  conn.off('ConditionRemoved', onRemoved);
  conn.off('ConditionDefinitionDeleted', onDeleted);
  check('Condition definition delete sends ConditionRemoved to the stage', removed === 1);
  check('Condition definition delete sent live (ConditionDefinitionDeleted)', deletedId === created.id);
  check('Snapshot after condition definition delete no longer has it', colourOf(await snapshot()) === undefined);
}
// Disabling an account closes its open realtime connections (the JWT is only checked at connect time).
{
  const admin = await http('POST', '/auth/login', null, { pseudo: 'admin', password: 'Test-Password-123!' });
  const users = await http('GET', '/admin/users', admin.token);
  const me = users.find((u) => u.pseudo === 'ts-gm');
  const live = new signalR.HubConnectionBuilder().withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => gm.token }).configureLogging(signalR.LogLevel.None).build();
  let told = false;
  live.on('AccountDisabled', () => { told = true; });
  await live.start();
  const body = (enabled) => ({ pseudo: me.pseudo, firstName: me.firstName, lastName: me.lastName, email: me.email, roleIds: [me.roles[0].id], isEnabled: enabled });
  await http('PUT', `/admin/users/${me.id}`, admin.token, body(false));
  await sleep(1500);
  check('Disabled account is told to sign out (AccountDisabled)', told);
  check('Disabled account realtime connection closed', live.state === signalR.HubConnectionState.Disconnected);
  await http('PUT', `/admin/users/${me.id}`, admin.token, body(true));
}
await conn.stop();
process.exit(ok ? 0 : 1);
