// End-to-end check of hub / journal / map pin access control.
//
// Needs a backend running on an EMPTY database (the script bootstraps the first
// SuperAdmin, then creates a GM, a player and an outsider). Never point it at real data.
//
//   docker run -d --name noctaris-test-db -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test \
//     -e POSTGRES_DB=noctaris_test -p 5433:5432 postgres:16-alpine
//   cd backend/Noctaris
//   export JwtKey=<any 64+ char string> ConnectionStrings__DefaultConnection="Host=localhost;Port=5433;Database=noctaris_test;Username=test;Password=test"
//   dotnet ef database update --connection "$ConnectionStrings__DefaultConnection"
//   ASPNETCORE_URLS=http://localhost:5099 dotnet run --no-launch-profile
//   node tests/integration/access-control.mjs        # from the repo root
//
// Exit code 0 = all checks passed. Login is rate-limited, so the run waits ~1 min.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const signalR = require('@microsoft/signalr');

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(method, path, token, body, clientId) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(clientId ? { 'X-Client-Id': clientId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, data };
}
async function must(method, path, token, body, clientId) {
  let r = await http(method, path, token, body, clientId);
  while (r.status === 429) { console.log(`  (${path} rate limited, waiting 20s)`); await sleep(20000); r = await http(method, path, token, body, clientId); }
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

// Collects every event a connection receives, so we can assert on what reached (or did not reach) each socket.
async function connect(token, label) {
  const conn = new signalR.HubConnectionBuilder()
    .withUrl(`${BASE}/hubs/game`, { accessTokenFactory: () => token })
    .configureLogging(signalR.LogLevel.None)
    .build();
  const events = [];
  for (const ev of ['MapPinCreated', 'MapPinUpdated', 'MapPinDeleted', 'MapPinVisibilityChanged',
    'JournalEntryCreated', 'JournalEntryUpdated', 'JournalEntryDeleted', 'PingReceived', 'StageSnapshot',
    'ConnectedUsersSnapshot', 'UserConnected', 'UserDisconnected']) {
    conn.on(ev, (...args) => events.push({ ev, args }));
  }
  await conn.start();
  return { conn, events, label };
}
const tryInvoke = async (c, method, ...args) => {
  try { await c.conn.invoke(method, ...args); return null; } catch (e) { return e.message; }
};
const received = (c, ev, pred = () => true) => c.events.filter((e) => e.ev === ev && pred(e.args));
const rawPayloads = (c) => JSON.stringify(c.events);

// ---------- setup ----------
// Login is rate-limited (5/min per IP): wait out a 429 instead of failing.
async function login(pseudo) {
  for (;;) {
    const r = await http('POST', '/auth/login', null, { pseudo, password: PWD });
    if (r.status === 429) { console.log('  (login rate limit, waiting 20s)'); await sleep(20000); continue; }
    if (r.status >= 300) throw new Error(`login ${pseudo} -> ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
}
await must('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
const admin = await login('admin');
const PLAYER_ROLE = [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }];
const ADMIN_ROLE = [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }];
for (const [p, roles] of [['gm', ADMIN_ROLE], ['player', PLAYER_ROLE], ['outsider', PLAYER_ROLE]]) {
  await must('POST', '/auth/register', admin.token, { pseudo: p, password: PWD, email: `${p}@test.local`, firstName: p, lastName: p, roles });
}
const gm = await login('gm');
const player = await login('player');
const outsider = await login('outsider');

const world = await must('POST', '/world', gm.token, { name: 'W', description: 'd', owner: { id: gm.user.id } });
const camp = await must('POST', '/campaign', gm.token, { name: 'C', description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
await must('POST', '/map', gm.token, { name: 'M', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
const maps = await must('GET', `/map/${camp.id}/all`, gm.token);
const mapList = Array.isArray(maps) ? maps : (maps.maps ?? maps.dto ?? []);
const mapId = mapList[0].id;
const stageId = mapList[0].stages[0].id; // map creation auto-creates a level-0 stage
console.log('setup ok', { campaign: camp.id, map: mapId, stage: stageId });

// ---------- connections ----------
const cGm = await connect(gm.token, 'gm');
const cPl = await connect(player.token, 'player');
const cOut = await connect(outsider.token, 'outsider');

check('GM joins campaign', (await tryInvoke(cGm, 'JoinCampaign', camp.id)) === null);
check('GM joins stage', (await tryInvoke(cGm, 'JoinStage', stageId)) === null);
check('Player joins campaign', (await tryInvoke(cPl, 'JoinCampaign', camp.id)) === null);
check('Player joins stage', (await tryInvoke(cPl, 'JoinStage', stageId)) === null);
check('Outsider refused JoinCampaign', (await tryInvoke(cOut, 'JoinCampaign', camp.id)) !== null);
check('Outsider refused JoinStage', (await tryInvoke(cOut, 'JoinStage', stageId)) !== null);
check('Outsider refused RequestStageSnapshot', (await tryInvoke(cOut, 'RequestStageSnapshot', stageId)) !== null);
await sleep(300);
check('Outsider received no snapshot', received(cOut, 'StageSnapshot').length === 0);
check('Player gets stage snapshot', (await tryInvoke(cPl, 'RequestStageSnapshot', stageId)) === null);
await sleep(300);
check('Player received snapshot', received(cPl, 'StageSnapshot').length === 1);

// ---------- pins ----------
const pinBase = { mapStageId: stageId, posX: 10, posY: 10, type: 'Text', triggerRadius: 1, isPickupable: false };
const SECRET = 'SECRET-GM-NOTE-' + Date.now();
const note = await must('POST', '/mappin', gm.token, { ...pinBase, title: 'note', content: SECRET, isVisibleToPlayers: false, isClickable: false, triggerOnApproach: false }, 'gm-client');
const trap = await must('POST', '/mappin', gm.token, { ...pinBase, title: 'trap', content: 'trap', isVisibleToPlayers: false, isClickable: false, triggerOnApproach: true }, 'gm-client');
await sleep(400);
check('Hidden GM note: GM socket gets it', received(cGm, 'MapPinCreated', (a) => a[1].id === note.id).length === 1);
check('Hidden GM note: player socket does NOT get it', received(cPl, 'MapPinCreated', (a) => a[1].id === note.id).length === 0);
check('Hidden GM note content never reaches player socket', !rawPayloads(cPl).includes(SECRET));
check('Hidden approach pin: player gets it (needed client-side)', received(cPl, 'MapPinCreated', (a) => a[1].id === trap.id).length === 1);

const plPins = await http('GET', `/mappin/stage/${stageId}`, player.token);
const gmPins = await http('GET', `/mappin/stage/${stageId}`, gm.token);
check('REST pins: player list excludes GM note', plPins.status === 200 && !plPins.data.some((p) => p.id === note.id) && plPins.data.some((p) => p.id === trap.id));
check('REST pins: GM list includes GM note', gmPins.status === 200 && gmPins.data.some((p) => p.id === note.id));
check('REST pins: outsider refused (403)', (await http('GET', `/mappin/stage/${stageId}`, outsider.token)).status === 403);
check('REST pins: player cannot create (403)', (await http('POST', '/mappin', player.token, { ...pinBase, title: 'x', isVisibleToPlayers: true, isClickable: false, triggerOnApproach: false })).status === 403);
check('REST pins: player cannot delete (403)', (await http('DELETE', `/mappin/${trap.id}`, player.token)).status === 403);
check('REST pins: player cannot change visibility (403)', (await http('PUT', `/mappin/${note.id}/visibility`, player.token, { isVisible: true })).status === 403);
check('REST pins: player can log a trigger', (await http('POST', `/mappin/${trap.id}/trigger`, player.token)).status === 200);

await must('PUT', `/mappin/${note.id}/visibility`, gm.token, { isVisible: true }, 'gm-client');
await sleep(400);
check('Reveal: player receives full pin', received(cPl, 'MapPinUpdated', (a) => a[1].id === note.id && a[1].content === SECRET).length === 1);
check('Reveal: GM receives visibility change', received(cGm, 'MapPinVisibilityChanged', (a) => a[1] === note.id && a[2] === true).length === 1);
await must('PUT', `/mappin/${note.id}/visibility`, gm.token, { isVisible: false }, 'gm-client');
await sleep(400);
check('Hide again: player receives delete', received(cPl, 'MapPinDeleted', (a) => a[1] === note.id).length === 1);

// ---------- journal ----------
const PRIV = 'PRIVATE-JOURNAL-' + Date.now();
const priv = await must('POST', '/journal', gm.token, { title: PRIV, content: PRIV, campaignId: camp.id, isPublic: false }, 'gm-client');
const pub = await must('POST', '/journal', gm.token, { title: 'public', content: 'hello', campaignId: camp.id, isPublic: true }, 'gm-client');
await sleep(400);
check('Private journal: GM socket gets it', received(cGm, 'JournalEntryCreated', (a) => a[1].id === priv.dto.id).length === 1);
check('Private journal: never reaches player socket', !rawPayloads(cPl).includes(PRIV));
check('Public journal: player gets it', received(cPl, 'JournalEntryCreated', (a) => a[1].id === pub.dto.id).length === 1);

const PRIV2 = 'NOW-PRIVATE-' + Date.now();
await must('PUT', '/journal', gm.token, { id: pub.dto.id, title: PRIV2, content: PRIV2, campaignId: camp.id, isPublic: false }, 'gm-client');
await sleep(400);
check('Public->private: player gets delete', received(cPl, 'JournalEntryDeleted', (a) => a[1] === pub.dto.id).length === 1);
check('Public->private: new content never reaches player', !rawPayloads(cPl).includes(PRIV2));

const plJournal = await http('GET', `/journal/campaign/${camp.id}`, player.token);
check('REST journal: player sees no private entry', plJournal.status === 200 && plJournal.data.every((e) => e.isPublic));
const gmJournal = await http('GET', `/journal/campaign/${camp.id}`, gm.token);
check('REST journal: GM sees private entries', gmJournal.status === 200 && gmJournal.data.some((e) => !e.isPublic));
check('REST journal: outsider refused (403)', (await http('GET', `/journal/campaign/${camp.id}`, outsider.token)).status === 403);
check('REST journal: player cannot edit (403)', (await http('PUT', '/journal', player.token, { id: priv.dto.id, title: 'x', content: 'x', campaignId: camp.id, isPublic: true })).status === 403);
check('REST journal: player cannot delete (403)', (await http('DELETE', `/journal/${priv.dto.id}`, player.token)).status === 403);
check('REST journal: outsider cannot create (403)', (await http('POST', '/journal', outsider.token, { title: 'x', content: 'x', campaignId: camp.id, isPublic: true })).status === 403);

// ---------- pings ----------
await tryInvoke(cPl, 'SendPing', stageId, 1, 2, 'FAKE-NAME', gm.user.id);
await tryInvoke(cOut, 'SendPing', stageId, 3, 4, 'OUTSIDER', outsider.user.id);
await sleep(400);
const pings = received(cGm, 'PingReceived');
check('Ping: sender identity comes from the server', pings.some((p) => p.args[3] === 'player' && p.args[4] === player.user.id) && !pings.some((p) => p.args[3] === 'FAKE-NAME'));
check('Ping: outsider ping is dropped', !pings.some((p) => p.args[3] === 'outsider' || p.args[3] === 'OUTSIDER'));

// ---------- reconnect ----------
await cPl.conn.stop();
const cPl2 = await connect(player.token, 'player-reconnected');
await tryInvoke(cPl2, 'JoinCampaign', camp.id);
await tryInvoke(cPl2, 'JoinStage', stageId);
const pub2 = await must('POST', '/journal', gm.token, { title: 'after-reconnect', content: 'x', campaignId: camp.id, isPublic: true }, 'gm-client');
await sleep(400);
check('Reconnect: player receives events again', received(cPl2, 'JournalEntryCreated', (a) => a[1].id === pub2.dto.id).length === 1);

// ---------- removed debug endpoint ----------
const dbg = await http('POST', `/debugRealtime/delete?stageId=${stageId}&tokenId=x`, null);
check('Debug endpoint removed', dbg.status === 404 || dbg.status === 405, `status ${dbg.status}`);

for (const c of [cGm, cPl2, cOut]) await c.conn.stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
