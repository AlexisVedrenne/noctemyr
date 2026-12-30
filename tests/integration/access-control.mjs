// End-to-end check of hub / journal / map pin access control.
//
// Needs a backend running on an EMPTY database (the script bootstraps the first
// SuperAdmin, then creates a GM, a player and an outsider). Never point it at real data.
//
//   docker run -d --name noctaris-test-db -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test \
//     -e POSTGRES_DB=noctaris_test -p 5433:5432 postgres:16-alpine
//   cd backend/Noctaris
//   export Bootstrap__Token=bootstrap   # first-run token the suites send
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
    'JournalEntryCreated', 'JournalEntryUpdated', 'JournalEntryDeleted', 'PingReceived', 'RulerUpdated', 'StageSnapshot', 'StageUpdated',
    'ConnectedUsersSnapshot', 'UserConnected', 'UserDisconnected', 'CampaignPlayersChanged', 'CampaignAccessRevoked', 'CampaignRoleChanged', 'CombatSessionUpdated',
    'CharacterNoteSaved', 'CharacterNoteDeleted', 'CursorMoved', 'PlayerSpeaking', 'PlayerStoppedSpeaking',
    'TokenCreated', 'TokenMovedToStage', 'CharacterCreated', 'CharacterUpdated', 'CombatStarted', 'CombatParticipantUpdated',
    'TokenSheetUpdated', 'InventoryItemAdded', 'InventoryItemUpdated', 'MessageCreated']) {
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
// First-run: the instance asks for its first account, and only with the right token.
check('Bootstrap status: needed on an empty database', (await http('GET', '/auth/bootstrap/status')).data?.needed === true);
check('Bootstrap: wrong first-run token refused (403)',
  (await http('POST', '/auth/bootstrap', null, { token: 'not-the-token', pseudo: 'intruder', password: PWD, firstName: 'I', lastName: 'I' })).status === 403);
await must('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
check('Bootstrap status: not needed once the first account exists', (await http('GET', '/auth/bootstrap/status')).data?.needed === false);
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
// New campaigns start in Preparation, where players cannot act on the map: play the checks below in Active.
await must('PUT', `/campaign/${camp.id}/status`, gm.token, { status: 'Active' });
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
const TRAP = 'SECRET-TRAP-' + Date.now();
const note = await must('POST', '/mappin', gm.token, { ...pinBase, title: 'note', content: SECRET, isVisibleToPlayers: false, isClickable: false, triggerOnApproach: false }, 'gm-client');
const trap = await must('POST', '/mappin', gm.token, { ...pinBase, title: 'trap', content: TRAP, isVisibleToPlayers: false, isClickable: false, triggerOnApproach: true }, 'gm-client');
await sleep(400);
check('Hidden GM note: GM socket gets it', received(cGm, 'MapPinCreated', (a) => a[1].id === note.id).length === 1);
check('Hidden GM note: player socket does NOT get it', received(cPl, 'MapPinCreated', (a) => a[1].id === note.id).length === 0);
check('Hidden GM note content never reaches player socket', !rawPayloads(cPl).includes(SECRET));
check('Hidden approach pin: player socket does NOT get it', received(cPl, 'MapPinCreated', (a) => a[1].id === trap.id).length === 0 && !rawPayloads(cPl).includes(TRAP));

const plPins = await http('GET', `/mappin/stage/${stageId}`, player.token);
const gmPins = await http('GET', `/mappin/stage/${stageId}`, gm.token);
check('REST pins: player list has no hidden pin, not even an approach one', plPins.status === 200 && plPins.data.length === 0);
check('REST pins: GM list includes GM note', gmPins.status === 200 && gmPins.data.some((p) => p.id === note.id));
check('REST pins: outsider refused (403)', (await http('GET', `/mappin/stage/${stageId}`, outsider.token)).status === 403);
{
  // One level read again when a page's view arrives on it: members only.
  const one = await http('GET', `/map/stage/${stageId}`, player.token);
  check('REST level: a member reads it (with its portals list)', one.status === 200 && one.data.id === stageId && Array.isArray(one.data.portals));
  check('REST level: outsider refused (403)', (await http('GET', `/map/stage/${stageId}`, outsider.token)).status === 403);
}
{
  // Pins panel: every pin of the campaign, for its GMs only (hidden ones included).
  const all = await http('GET', `/mappin/campaign/${camp.id}`, gm.token);
  check('REST pins: GM gets every pin of the campaign, hidden ones included',
    all.status === 200 && [note.id, trap.id].every((id) => all.data.some((p) => p.id === id && p.mapStageId === stageId)), JSON.stringify(all.data?.length));
  check('REST pins: campaign list refused to a player and an outsider (403)',
    (await http('GET', `/mappin/campaign/${camp.id}`, player.token)).status === 403
    && (await http('GET', `/mappin/campaign/${camp.id}`, outsider.token)).status === 403);
}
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
await tryInvoke(cPl, 'SendPing', stageId, 1, 2, 'focus');
await tryInvoke(cPl, 'SendPing', stageId, 5, 6, 'alert'); // < 250 ms after the first: dropped
await tryInvoke(cOut, 'SendPing', stageId, 3, 4, 'ping');
await tryInvoke(cGm, 'SendPing', stageId, 7, 8, 'focus');
await sleep(400);
await tryInvoke(cGm, 'SendPing', stageId, 9, 10, 'alert');
await tryInvoke(cPl, 'SendPing', stageId, 11, 12, 'bogus');
await sleep(400);
const pings = received(cGm, 'PingReceived');
const plPing = pings.find((p) => p.args[1] === 1);
check('Ping: sender identity comes from the server', plPing?.args[3] === 'player' && plPing?.args[4] === player.user.id);
check('Ping: a player cannot send a focus ping (becomes a plain ping)', plPing?.args[5] === 'ping');
check('Ping: more than one ping per 250 ms is dropped', !pings.some((p) => p.args[1] === 5));
check('Ping: outsider ping is dropped', !pings.some((p) => p.args[1] === 3 || p.args[4] === outsider.user.id));
check('Ping: GM focus ping reaches the players', received(cPl, 'PingReceived', (a) => a[1] === 7 && a[5] === 'focus').length === 1);
check('Ping: GM alert ping keeps its kind', received(cPl, 'PingReceived', (a) => a[1] === 9 && a[5] === 'alert').length === 1);
check('Ping: unknown kind becomes a plain ping', pings.some((p) => p.args[1] === 11 && p.args[5] === 'ping'));

// ---------- live cursors: to the others only, throttled, the clear always goes through ----------
await tryInvoke(cPl, 'SendCursor', stageId, 10, 20);
await tryInvoke(cPl, 'SendCursor', stageId, 11, 21); // < 30 ms later: dropped
await tryInvoke(cPl, 'SendCursor', stageId, null, null);
await tryInvoke(cOut, 'SendCursor', stageId, 30, 40);
await sleep(400);
const cursorMoves = received(cGm, 'CursorMoved', (a) => a[1] === player.user.id);
check('Cursor: the GM sees the player cursor', cursorMoves.some((c) => c.args[2] === 10 && c.args[3] === 20));
check('Cursor: moves faster than 33 Hz are dropped', !cursorMoves.some((c) => c.args[2] === 11));
check('Cursor: the clear right after a move still goes through', cursorMoves.length >= 2 && cursorMoves[cursorMoves.length - 1].args[2] === null);
check('Cursor: never sent back to its own connection', received(cPl, 'CursorMoved', (a) => a[1] === player.user.id).length === 0);
check('Cursor: outsider cursor is dropped', received(cGm, 'CursorMoved', (a) => a[1] === outsider.user.id).length === 0);

// ---------- shared ruler: throttled while measuring, the clear always goes through ----------
await tryInvoke(cPl, 'SendRuler', stageId, 0, 0, 100, 0, 'x', '#ff0000');
await tryInvoke(cPl, 'SendRuler', stageId, 0, 0, 150, 0, 'x', '#ff0000');
await tryInvoke(cPl, 'SendRuler', stageId, null, null, null, null, 'x', '#ff0000');
await sleep(400);
const rulers = received(cGm, 'RulerUpdated', (a) => a[1] === player.user.id);
check('Ruler: updates sent faster than 12 Hz are dropped', rulers.filter((r) => r.args[4] !== null).length === 1);
check('Ruler: clear right after a move still reaches the others', rulers.length >= 1 && rulers[rulers.length - 1].args[4] === null);

// ---------- speaking: voice level, throttled, the server says "stopped" when the speaker leaves or drops ----------
await tryInvoke(cPl, 'SendSpeaking', stageId, 'tok-1', 2);
await tryInvoke(cPl, 'SendSpeaking', stageId, 'tok-1', 3); // < 100 ms later: dropped
await sleep(150);
await tryInvoke(cPl, 'SendSpeaking', stageId, 'tok-1', 9); // clamped to 3
await tryInvoke(cOut, 'SendSpeaking', stageId, 'tok-x', 2);
await sleep(300);
const speaks = received(cGm, 'PlayerSpeaking', (a) => a[1] === player.user.id);
check('Speaking: the GM gets the player\'s voice level', speaks.length >= 1 && speaks[0].args[2] === 'tok-1' && speaks[0].args[3] === 2);
check('Speaking: messages under 100 ms apart are dropped', speaks.length === 2);
check('Speaking: level clamped to 1..3', speaks[1]?.args[3] === 3);
check('Speaking: outsider dropped', received(cGm, 'PlayerSpeaking', (a) => a[1] === outsider.user.id).length === 0);
await tryInvoke(cPl, 'LeaveStage', stageId);
await sleep(300);
check('Speaking: leaving the level while speaking sends "stopped"', received(cGm, 'PlayerStoppedSpeaking', (a) => a[1] === player.user.id).length === 1);
await tryInvoke(cPl, 'JoinStage', stageId);
await tryInvoke(cPl, 'SendSpeaking', stageId, 'tok-1', 1);
await sleep(200);

// ---------- reconnect ----------
await cPl.conn.stop();
const cPl2 = await connect(player.token, 'player-reconnected');
await tryInvoke(cPl2, 'JoinCampaign', camp.id);
await tryInvoke(cPl2, 'JoinStage', stageId);
const pub2 = await must('POST', '/journal', gm.token, { title: 'after-reconnect', content: 'x', campaignId: camp.id, isPublic: true }, 'gm-client');
await sleep(400);
// A copy of a message is a second notification on the page.
{
  const copies = async (token) => {
    const { dto } = await must('POST', '/chat', token, { content: '/sr 1d20', campaignId: camp.id });
    await sleep(400);
    return [cGm, cPl2].map((c) => received(c, 'MessageCreated', (a) => a[1].id === dto.id).length).join(' ');
  };
  check('Chat: a secret roll reaches a GM author once, not the player', (await copies(gm.token)) === '1 0');
  check('Chat: a secret roll reaches a player author once, and the GM once', (await copies(player.token)) === '1 1');
}
check('Reconnect: player receives events again', received(cPl2, 'JournalEntryCreated', (a) => a[1].id === pub2.dto.id).length === 1);
check('Speaking: a connection dropped while speaking sends "stopped"', received(cGm, 'PlayerStoppedSpeaking', (a) => a[1] === player.user.id).length === 2);
check('Cursor: a closed connection clears its cursor on the others', received(cGm, 'CursorMoved', (a) => a[1] === player.user.id && a[2] === null).length >= 2);
const playerLeft = () => received(cGm, 'UserDisconnected', (a) => a[1] === player.user.id).length;
check('Presence: last connection closed -> offline', playerLeft() === 1, String(playerLeft()));

// ---------- presence: second tab ----------
// Closing one of two tabs must not show the player offline.
const cTab = await connect(player.token, 'player-second-tab');
await tryInvoke(cTab, 'JoinCampaign', camp.id);
await cTab.conn.stop();
await sleep(400);
check('Presence: closing a second tab keeps the player online', playerLeft() === 1, String(playerLeft()));

// =====================================================================
// Content controllers: maps, walls, portals, tokens, characters, playlist,
// inventory, exploration, media, worlds, export, lore/timeline, combat.
// =====================================================================
const st = async (method, path, token, body) => (await http(method, path, token, body)).status;
const is403 = (s) => s === 403;

// A second campaign owned by the admin: the "foreign" campaign used for cross-campaign checks.
// Character types belong to an account: the GM's for their campaign, the admin's for the foreign one.
const typeRes = await must('POST', '/characterType', gm.token, { name: 'Humain' });
const typeId = typeRes.id;
const fTypeId = (await must('POST', '/characterType', admin.token, { name: 'Humain' })).id;
const fWorld = await must('POST', '/world', admin.token, { name: 'FW', description: 'd', owner: { id: admin.user.id } });
const fCamp = await must('POST', '/campaign', admin.token, { name: 'FC', description: 'd', world: { id: fWorld.id }, worldId: fWorld.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/map', admin.token, { name: 'FM', description: 'd', gridSize: 50, showGrid: true, campaign: { id: fCamp.id } });
const fStageId = (await must('GET', `/map/${fCamp.id}/all`, admin.token))[0].stages[0].id;
const fChar = (await must('POST', '/character', admin.token, { name: 'Foreign', type: { id: fTypeId }, campaign: { id: fCamp.id } })).dto;

// GM side of the main campaign: a second stage, a player character and an NPC, both with tokens.
await must('POST', '/map', gm.token, { name: 'M2', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
const allMaps = await must('GET', `/map/${camp.id}/all`, gm.token);
const stage2Id = allMaps.find((m) => m.name === 'M2').stages[0].id;
const pc = (await must('POST', '/character', gm.token, { name: 'PC', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
const npc = (await must('POST', '/character', gm.token, { name: 'NPC', type: { id: typeId }, campaign: { id: camp.id } })).dto;
await must('POST', `/token/${pc.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
await must('POST', `/token/${npc.id}/${stageId}`, gm.token, { positionX: 50, positionY: 0, rotation: 0 });
const stageTokens = await must('GET', `/token/all/stage/${stageId}`, gm.token);
const pcToken = stageTokens.find((t) => t.character?.id === pc.id);
const npcToken = stageTokens.find((t) => t.character?.id === npc.id);

// --- hidden pins: given by the server to the player who finds them ---
{
  const reveal = (body, who = player) => http('POST', `/mappin/stage/${stageId}/reveal`, who.token, body);
  const pin = (over) => must('POST', '/mappin', gm.token, { ...pinBase, isVisibleToPlayers: false, isClickable: false, triggerOnApproach: false, ...over }, 'gm-client');
  const chest = await pin({ posX: 900, posY: 900, title: 'chest', content: 'chest', isClickable: true });
  const once = await pin({ posX: 20, posY: 20, title: 'once', content: 'once', triggerOnApproach: true, triggerMaxCount: 1 });
  const far = await pin({ posX: 400, posY: 400, title: 'far', content: 'far', triggerOnApproach: true });
  const ids = (r) => (Array.isArray(r.data) ? r.data.map((p) => p.id) : []);

  const near = await reveal({ tokenId: pcToken.id });
  check('Reveal: approach pins near the token come with their content', near.status === 200 && near.data.find((p) => p.id === trap.id)?.content === TRAP && ids(near).includes(once.id));
  check('Reveal: a far approach pin, a clickable one and a GM note do not come', ![far.id, chest.id, note.id].some((id) => ids(near).includes(id)));
  check('Reveal: the number of triggers is held by the server', !ids(await reveal({ tokenId: pcToken.id })).includes(once.id));
  check('Reveal: a click on a clickable pin', ids(await reveal({ x: 910, y: 905 })).join() === chest.id);
  check('Reveal: a click elsewhere, or on a pin that is not clickable, gives nothing',
    ids(await reveal({ x: 600, y: 600 })).length === 0 && ids(await reveal({ x: 10, y: 10 })).length === 0);
  check('Reveal: with the token of someone else (403)', (await reveal({ tokenId: npcToken.id })).status === 403);
  check('Reveal: outsider refused (403)', (await reveal({ x: 910, y: 905 }, outsider)).status === 403);
  for (const p of [chest, once, far]) await must('DELETE', `/mappin/${p.id}`, gm.token);
}

// --- hidden names: replaced before they leave the server ---
{
  const NAME = 'SECRET-NAME-' + Date.now();
  const spy = (await must('POST', '/character', gm.token, { name: NAME, type: { id: typeId }, campaign: { id: camp.id }, hideNameForPlayers: true }, 'gm-client')).dto;
  if (!spy.hideNameForPlayers) await must('PUT', '/character', gm.token, { ...spy, type: { id: typeId }, hideNameForPlayers: true }, 'gm-client');
  await must('POST', `/token/${spy.id}/${stageId}`, gm.token, { positionX: 200, positionY: 200, rotation: 0 }, 'gm-client');
  await must('PUT', '/character', gm.token, { ...spy, type: { id: typeId }, hideNameForPlayers: true }, 'gm-client');
  const token = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === spy.id);
  const fight = await must('POST', `/campaign/${camp.id}/combat`, gm.token, { mapStageId: stageId }, 'gm-client');
  const joined = (await must('POST', `/campaign/${camp.id}/combat/${fight.id}/join`, gm.token, { tokenId: token.id }, 'gm-client')).session;
  const fighter = joined.participants.find((p) => p.characterId === spy.id);
  await must('PUT', `/campaign/${camp.id}/combat/${fight.id}/participants/${fighter.id}`, gm.token, { currentHp: 5, maxHp: 9 }, 'gm-client');
  await must('POST', `/campaign/${camp.id}/combat/${fight.id}/hp`, gm.token, { participantIds: [fighter.id], amount: 1, kind: 'damage' }, 'gm-client');
  await tryInvoke(cPl2, 'RequestStageSnapshot', stageId);
  await tryInvoke(cGm, 'RequestStageSnapshot', stageId);
  await sleep(500);
  const seen = received(cPl2, 'CombatSessionUpdated').at(-1)?.args[1]?.participants.find((p) => p.characterId === spy.id);
  check('Hidden name: "???" for the player, HP still sent', seen?.name === '???' && seen?.maxHp > 0, JSON.stringify(seen));
  check('Hidden name: token and character events reach the player without it',
    received(cPl2, 'TokenCreated', (a) => a[1].character?.name === '???').length === 1 && received(cPl2, 'CharacterUpdated', (a) => a[1].id === spy.id && a[1].name === '???').length >= 1);
  check('Hidden name: never in anything the player socket received', !rawPayloads(cPl2).includes(NAME));
  check('Hidden name: the GM gets it (events, snapshot, fight)', ['CharacterUpdated', 'TokenCreated', 'StageSnapshot', 'CombatSessionUpdated'].every((ev) => JSON.stringify(received(cGm, ev)).includes(NAME)));
  for (const path of [`/character/all/campaign/${camp.id}`, `/character/${spy.id}`, `/token/all/stage/${stageId}`, `/token/all/character/${spy.id}`, `/campaign/${camp.id}/combat`, `/chat/campaign/${camp.id}`]) {
    const mine = await http('GET', path, player.token);
    const theirs = await http('GET', path, gm.token);
    const label = path.replace(camp.id, '…').replace(spy.id, '…').replace(stageId, '…');
    if (mine.status === 404 && theirs.status === 404) { check(`Hidden name: route exists ${label}`, false); continue; }
    check(`Hidden name: not in ${label} for the player, there for the GM`, !JSON.stringify(mine.data).includes(NAME) && JSON.stringify(theirs.data).includes(NAME), `${mine.status}/${theirs.status}`);
  }
  // Lists nested in an answer have leaked these before (campaign → messages, campaign → characters): look everywhere.
  const ROLL = 'SECRET-ROLL-' + Date.now();
  await must('POST', '/chat', gm.token, { content: `/sr 1d20 [${ROLL}]`, campaignId: camp.id }, 'gm-client');
  check('Secret roll: the GM reads it back', JSON.stringify((await http('GET', `/chat/campaign/${camp.id}`, gm.token)).data).includes(ROLL));
  const leaks = [];
  let read = 0;
  for (const path of ['/campaign/all', `/campaign/${camp.id}`, '/world/all', `/world/${world.id}`, '/character/all', `/character/${pc.id}`, `/character/all/campaign/${camp.id}`,
    `/map/${camp.id}/all`, `/map/stage/${stageId}`, `/token/all/stage/${stageId}`, `/campaign/${camp.id}/combat`, `/chat/campaign/${camp.id}`, `/journal/campaign/${camp.id}`,
    `/playlist/campaign/${camp.id}`, `/characterType/campaign/${camp.id}`, `/mappin/stage/${stageId}`, '/user/profile', '/media/resources']) {
    const { status, data } = await http('GET', path, player.token);
    if (status === 200) read++;
    const text = JSON.stringify(data) ?? '';
    for (const secret of [NAME, ROLL, TRAP, SECRET]) if (text.includes(secret)) leaks.push(`${secret.slice(0, 11)} in ${path}`);
  }
  check('No GM secret in any answer to the player', leaks.length === 0 && read >= 12, `${read} read ${leaks.join(', ')}`);
  await must('DELETE', `/campaign/${camp.id}/combat/${fight.id}`, gm.token);
  await must('DELETE', `/character/${spy.id}`, gm.token);
}

// --- sheets of the GM's characters: a player gets the few numbers the screen shows, never the sheet ---
{
  // Every sheet found under a character without a player, wherever it is nested.
  const sheetsIn = (v, path = '') => {
    if (!v || typeof v !== 'object') return [];
    if (Array.isArray(v)) return v.flatMap((x, i) => sheetsIn(x, `${path}[${i}]`));
    const npcToken = v.character && typeof v.character === 'object' && !v.character.owner;
    const npcSelf = 'tokenWidthCells' in v && !v.owner;
    const here = (npcToken || npcSelf) && (v.sheetData || (npcSelf && v.inventory)) ? [path] : [];
    return here.concat(Object.entries(v).flatMap(([k, x]) => sheetsIn(x, `${path}.${k}`)));
  };
  const LOOT = 'SECRET-LOOT-' + Date.now();
  const type = { id: typeId };
  const ogre = (await must('POST', '/character', gm.token, { name: 'Ogre', type, campaign: { id: camp.id } }, 'gm-client')).dto;
  await must('PUT', '/character', gm.token, { ...ogre, type, isBoss: true, isLore: true, tokensShareSheet: false, inventory: LOOT }, 'gm-client');
  const base = JSON.parse((await must('PUT', `/character/${ogre.id}/sheet`, gm.token, { pvCurrent: 4 }, 'gm-client')).sheetData);
  await must('POST', `/token/${ogre.id}/${stageId}`, gm.token, { positionX: 300, positionY: 300, rotation: 0 }, 'gm-client');
  await must('POST', `/character/${ogre.id}/inventory`, gm.token, { name: LOOT, quantity: 1 }, 'gm-client');
  const tokenAs = async (who) => (await must('GET', `/token/all/stage/${stageId}`, who.token)).find((t) => t.character?.id === ogre.id);
  const token = await tokenAs(gm);
  const share = (hp) => Math.round((100 * hp) / base.pvMax);
  const fight = await must('POST', `/campaign/${camp.id}/combat`, gm.token, { mapStageId: stageId }, 'gm-client');
  await must('POST', `/campaign/${camp.id}/combat/${fight.id}/join`, gm.token, { tokenId: token.id }, 'gm-client');
  // The GM changes the sheet itself (not the combat panel).
  await must('PUT', `/character/${ogre.id}/sheet?tokenId=${token.id}`, gm.token, { pvCurrent: 2 }, 'gm-client');
  await tryInvoke(cPl2, 'RequestStageSnapshot', stageId);
  await sleep(500);
  const mine = await tokenAs(player);
  check('Sheet: the GM has it, the player only the Defense and the share of a boss\'s HP',
    !!token.sheetData && !token.publicSheet && mine.sheetData === null && mine.character.sheetData === null
      && mine.publicSheet?.defense === base.defense && mine.publicSheet?.hpPercent === share(2) && mine.character.publicSheet?.hpPercent === share(4), JSON.stringify(mine.publicSheet));
  const live = received(cPl2, 'TokenSheetUpdated', (a) => a[1] === token.id).at(-1)?.args;
  check('Sheet: changed live, the player gets the numbers only', live?.[2] === null && live[4]?.hpPercent === share(2) && live[4]?.defense === base.defense, JSON.stringify(live));
  check('Sheet: changed live, the GM gets it whole', JSON.parse(received(cGm, 'TokenSheetUpdated', (a) => a[1] === token.id).at(-1)?.args[2] ?? '{}').pvCurrent === 2);
  const fighter = received(cPl2, 'CombatParticipantUpdated', (a) => a[1].tokenId === token.id).at(-1)?.args[1];
  check('Sheet: changed during a fight, the player sees the new HP there', fighter?.currentHp === 2 && fighter?.maxHp === base.pvMax, JSON.stringify(fighter));

  await must('PUT', '/character', gm.token, { ...ogre, type, isBoss: false, isLore: true, tokensShareSheet: false }, 'gm-client');
  await sleep(300);
  check('Sheet: no longer a boss, no share of HP', received(cPl2, 'TokenSheetUpdated', (a) => a[1] === token.id).at(-1)?.args[4]?.hpPercent == null && (await tokenAs(player)).publicSheet?.hpPercent == null);
  const settings = (showDefenseToPlayers) => ({ permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: false }, combat: { initiativeMode: 'auto', showHpToPlayers: true, showDefenseToPlayers }, gameplay: {} });
  const before = (await must('GET', `/campaign/${camp.id}`, gm.token)).settingsJson;
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, settings(false));
  const blind = await tokenAs(player);
  check('Sheet: Defense hidden by the campaign setting', !!blind.publicSheet && blind.publicSheet.defense == null && blind.character.publicSheet?.defense == null, JSON.stringify(blind.publicSheet));
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, before ? JSON.parse(before) : settings(true));

  check('Inventory of a GM\'s character: refused to the player, given to the GM',
    is403(await st('GET', `/character/${ogre.id}/inventory`, player.token)) && (await must('GET', `/character/${ogre.id}/inventory`, gm.token)).length === 1);
  check('Inventory of a GM\'s character: the GM is told live, not the player',
    received(cGm, 'InventoryItemAdded', (a) => a[2].name === LOOT).length === 1 && received(cPl2, 'InventoryItemAdded', (a) => a[2].name === LOOT).length === 0);
  // Given to a player, then taken back: its sheet follows.
  await must('PUT', '/character', gm.token, { ...ogre, type, tokensShareSheet: false, owner: { id: player.user.id } }, 'gm-client');
  await sleep(300);
  const given = received(cPl2, 'TokenSheetUpdated', (a) => a[1] === token.id).at(-1)?.args;
  check('Sheet: a character given to a player comes with its sheet', !!given?.[2] && given[4] == null && !!(await tokenAs(player)).sheetData);
  await must('PUT', '/character', gm.token, { ...ogre, type, isLore: true, tokensShareSheet: false, owner: null }, 'gm-client');
  await sleep(300);
  check('Sheet: taken back, hidden again', received(cPl2, 'TokenSheetUpdated', (a) => a[1] === token.id).at(-1)?.args[2] === null && (await tokenAs(player)).sheetData === null);

  const events = cPl2.events.filter((e) => !(['CharacterUpdated', 'TokenSheetUpdated'].includes(e.ev) && JSON.stringify(e).includes(player.user.id)));
  check('Sheet: none in anything the player socket received', sheetsIn(events).length === 0 && !rawPayloads(cPl2).includes(LOOT), sheetsIn(events).slice(0, 3).join(' '));
  check('Sheet: the same search finds them on the GM socket', sheetsIn(cGm.events).length > 0 && rawPayloads(cGm).includes(LOOT));
  const leaks = [];
  for (const path of [`/campaign/${camp.id}`, '/campaign/all', '/character/all', `/character/${ogre.id}`, `/character/all/campaign/${camp.id}`, `/world/${world.id}/characters/lore`,
    `/token/all/stage/${stageId}`, `/token/all/character/${ogre.id}`, `/campaign/${camp.id}/combat`, `/map/${camp.id}/all`]) {
    const { status, data } = await http('GET', path, player.token);
    if (status !== 200 || sheetsIn(data).length || JSON.stringify(data).includes(LOOT)) leaks.push(`${status} ${path}`);
  }
  check('Sheet: none in any answer to the player', leaks.length === 0, leaks.join(', '));
  check('Sheet: a lore character is still listed', (await must('GET', `/world/${world.id}/characters/lore`, player.token)).some((c) => c.id === ogre.id));
  await must('DELETE', `/campaign/${camp.id}/combat/${fight.id}`, gm.token);
  await must('DELETE', `/character/${ogre.id}`, gm.token);
}

// --- maps / stages ---
check('Map list: outsider refused', is403(await st('GET', `/map/${camp.id}/all`, outsider.token)));
check('Map list: player allowed', (await st('GET', `/map/${camp.id}/all`, player.token)) === 200);
check('Map create: player refused', is403(await st('POST', '/map', player.token, { name: 'x', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } })));
check('Map create in foreign campaign: GM refused', is403(await st('POST', '/map', gm.token, { name: 'x', description: 'd', gridSize: 50, showGrid: true, campaign: { id: fCamp.id } })));
check('Stage activate: player refused', is403(await st('POST', `/map/stage/${stageId}/activate`, player.token)));
check('Time of day: player refused', is403(await st('PUT', `/map/stage/${stageId}/time`, player.token, { timeOfDay: 3 })));
check('Weather: player refused', is403(await st('PUT', `/map/stage/${stageId}/weather`, player.token, { weatherType: 'rain', weatherIntensity: 1 })));

// --- walls / doors ---
const wallBase = { mapStageId: stageId, x1: 0, y1: 0, x2: 100, y2: 0, isDoorOpen: false, isDoorLocked: false };
const door = await must('POST', `/map/stage/${stageId}/walls`, gm.token, { ...wallBase, type: 'door' });
const solid = await must('POST', `/map/stage/${stageId}/walls`, gm.token, { ...wallBase, type: 'solid' });
check('Wall create: player refused', is403(await st('POST', `/map/stage/${stageId}/walls`, player.token, { ...wallBase, type: 'solid' })));
check('Walls read: outsider refused', is403(await st('GET', `/map/stage/${stageId}/walls`, outsider.token)));
check('Door: player can open it', (await st('PUT', `/map/stage/${stageId}/walls/${door.id}`, player.token, { ...door, isDoorOpen: true, x1: 999, type: 'solid' })) === 200);
const doorAfter = (await must('GET', `/map/stage/${stageId}/walls`, gm.token)).find((w) => w.id === door.id);
check('Door: player only changed open state (no move, no retype)', doorAfter.isDoorOpen === true && doorAfter.x1 === 0 && doorAfter.type === 'door');
check('Solid wall: player refused', is403(await st('PUT', `/map/stage/${stageId}/walls/${solid.id}`, player.token, { ...solid, isDoorOpen: true })));
await must('PUT', `/map/stage/${stageId}/walls/${door.id}`, gm.token, { ...doorAfter, isDoorLocked: true });
check('Locked door: player refused', is403(await st('PUT', `/map/stage/${stageId}/walls/${door.id}`, player.token, { ...doorAfter, isDoorOpen: false })));
const win = await must('POST', `/map/stage/${stageId}/walls`, gm.token, { ...wallBase, type: 'window', isDoorLocked: true });
check('Locked window: player refused', is403(await st('PUT', `/map/stage/${stageId}/walls/${win.id}`, player.token, { ...win, isDoorOpen: true })));
check('Wall delete: player refused', is403(await st('DELETE', `/map/stage/${stageId}/walls/${solid.id}`, player.token)));
check('Light create: player refused', is403(await st('POST', `/map/stage/${stageId}/lights`, player.token, { mapStageId: stageId, positionX: 0, positionY: 0, colorHex: '#fff', rangeMeters: 5, attenuationMeters: 1, intensity: 1, animation: 'none', isActive: true })));

// --- portals ---
const portalBase = { sourceStageId: stageId, posX: 10, posY: 10, targetX: 0, targetY: 0, icon: 'door' };
check('Portal to foreign campaign: GM refused (400)', (await st('POST', `/map/stage/${stageId}/portals`, gm.token, { ...portalBase, targetStageId: fStageId })) === 400);
const portal = await must('POST', `/map/stage/${stageId}/portals`, gm.token, { ...portalBase, targetStageId: stage2Id });
check('Portal create: player refused', is403(await st('POST', `/map/stage/${stageId}/portals`, player.token, { ...portalBase, targetStageId: stage2Id })));
check('Traverse with NPC token: player refused', is403(await st('POST', `/map/stage/${stageId}/portals/${portal.id}/traverse`, player.token, { tokenId: npcToken.id })));
check('Traverse with own token: player allowed', (await st('POST', `/map/stage/${stageId}/portals/${portal.id}/traverse`, player.token, { tokenId: pcToken.id })) === 200);

// --- tokens --- (pc token is now on stage 2)
check('Tokens read: outsider refused', is403(await st('GET', `/token/all/stage/${stageId}`, outsider.token)));
check('Move NPC token: player refused', is403(await st('PUT', '/token', player.token, { ...npcToken, positionX: 500 })));
check('Move own token: player allowed', (await st('PUT', '/token', player.token, { ...pcToken, positionX: 100 })) === 200);
check('Delete NPC token: player refused', is403(await st('DELETE', `/token/${npcToken.id}`, player.token)));
check('Delete own token: player refused (only the GM takes tokens off the map)', is403(await st('DELETE', `/token/${pcToken.id}`, player.token)));
check('Create NPC token: player refused', is403(await st('POST', `/token/${npc.id}/${stageId}`, player.token, { positionX: 0, positionY: 0, rotation: 0 })));
// 403 since shared characters: control is checked in the stage's campaign, which this GM is not a member of.
check('Token on foreign stage: GM refused', [400, 403].includes(await st('POST', `/token/${npc.id}/${fStageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 })));
check('NPC condition: player refused', is403(await st('POST', `/token/${npcToken.id}/conditions`, player.token, { conditionDefinitionId: '00000000-0000-0000-0000-000000000000' })));

// --- characters ---
check('Character read: outsider refused', is403(await st('GET', `/character/${npc.id}`, outsider.token)));
check('Character create: player refused', is403(await st('POST', '/character', player.token, { name: 'x', type: { id: typeId }, campaign: { id: camp.id } })));
check('Character edit: player refused (incl. own)', is403(await st('PUT', '/character', player.token, { ...pc, owner: { id: player.user.id } })));
check('Character delete: player refused', is403(await st('DELETE', `/character/${npc.id}`, player.token)));
check('Character list: outsider refused', is403(await st('GET', `/character/all/campaign/${camp.id}`, outsider.token)));
check('Folder create: player refused', is403(await st('POST', '/character/folders', player.token, { campaignId: camp.id, name: 'x' })));

// --- playlist ---
const pl = await must('POST', `/playlist/campaign/${camp.id}`, gm.token, { name: 'Ambiance' });
const plId = pl.id ?? pl.dto?.id;
check('Playlist read: outsider refused', is403(await st('GET', `/playlist/campaign/${camp.id}`, outsider.token)));
check('Playlist read: player allowed', (await st('GET', `/playlist/campaign/${camp.id}`, player.token)) === 200);
check('Playlist create: player refused', is403(await st('POST', `/playlist/campaign/${camp.id}`, player.token, { name: 'x' })));
check('Playlist delete: player refused', is403(await st('DELETE', `/playlist/${plId}`, player.token)));
check('Playlist stop: player refused', is403(await st('POST', `/playlist/campaign/${camp.id}/stop`, player.token)));

// --- inventory ---
check('Inventory add to NPC: player refused', is403(await st('POST', `/character/${npc.id}/inventory`, player.token, { name: 'x', quantity: 1 })));
const item = (await must('POST', `/character/${pc.id}/inventory`, player.token, { name: 'Torch', quantity: 1 })).item;
check('Inventory add to own character: player allowed', !!item?.id);
check('Inventory read: outsider refused', is403(await st('GET', `/character/${pc.id}/inventory`, outsider.token)));
check('Give item to foreign campaign: refused', [400, 403].includes(await st('POST', `/character/${pc.id}/inventory/${item.id}/give`, player.token, { targetCharacterId: fChar.id })));
check('Give item to same-campaign character: allowed', (await st('POST', `/character/${pc.id}/inventory/${item.id}/give`, player.token, { targetCharacterId: npc.id })) === 200);

// --- exploration ---
const explo = (charId) => ({ characterId: charId, mapStageId: stageId, explorationCircles: [{ centerX: 1, centerY: 1, radius: 5, startRadians: 0, endRadians: 1, orderIndex: 0 }] });
check('Exploration save for NPC: player refused', is403(await st('POST', '/exploration-history/save', player.token, explo(npc.id))));
check('Exploration save for own character: player allowed', (await st('POST', '/exploration-history/save', player.token, explo(pc.id))) === 200);
check('Exploration read without history: 204 (not an error)', (await st('GET', `/exploration-history/${npc.id}/${stageId}`, gm.token)) === 204);
check('Exploration read: outsider refused', is403(await st('GET', `/exploration-history/${pc.id}/${stageId}`, outsider.token)));
check('Fog reset: player refused', is403(await st('DELETE', `/exploration-history/stage/${stageId}`, player.token)));

// --- media ---
const folder = (await must('POST', '/media/folder', gm.token, { entityId: camp.id, entityType: 'Campaign', name: 'GM assets' })).folder;
check('Media folder delete: player refused', is403(await st('DELETE', `/media/folder/${folder.id}`, player.token)));
check('Media folder rename: player refused', is403(await st('POST', '/media/folder/rename', player.token, { ...folder, name: 'pwned' })));
check('Media folder delete: creator allowed', (await st('DELETE', `/media/folder/${folder.id}`, gm.token)) === 200);

// Writing media (folders, files, linked images) needs the right to change the item they belong to.
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const postForm = async (path, token, fields) => {
  const f = new FormData();
  f.append('file', new Blob([PNG], { type: 'image/png' }), 'x.png');
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return (await fetch(`${BASE}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: f })).status;
};
const uploadTo = (token, folderId) => postForm('/media/upload', token, { folderId });
const linkTo = (token, entityId, entityType) => postForm('/media/upload/file', token, { entityId, entityType });
const assets = (await must('POST', '/media/folder', gm.token, { entityId: camp.id, entityType: 'Campaign', name: 'Assets' })).folder;
check('Media upload: GM into a campaign folder', (await uploadTo(gm.token, assets.id)) === 200);
check('Media upload: player refused in a GM folder (403)', is403(await uploadTo(player.token, assets.id)));
check('Media upload: outsider refused (403)', is403(await uploadTo(outsider.token, assets.id)));
check('Media folder: player cannot create one on the campaign (403)', is403(await st('POST', '/media/folder', player.token, { entityId: camp.id, entityType: 'Campaign', name: 'x' })));
check('Media folder: outsider cannot add a subfolder (403)', is403(await st('POST', '/media/folder', outsider.token, { entityId: camp.id, entityType: 'Campaign', name: 'x', parentId: assets.id })));
check('Media folder: empty name refused (400)', (await st('POST', '/media/folder', gm.token, { entityId: camp.id, entityType: 'Campaign', name: '  ' })) === 400);
const pcFolder = await http('POST', '/media/folder', player.token, { entityId: pc.id, entityType: 'Character', name: 'Jetons' });
check('Media folder: player creates one on their own character', pcFolder.status === 200);
check('Media upload: player into their own character\'s folder', (await uploadTo(player.token, pcFolder.data?.folder?.id)) === 200);
check('Media folder: player refused on an NPC (403)', is403(await st('POST', '/media/folder', player.token, { entityId: npc.id, entityType: 'Character', name: 'x' })));
check('Media link upload: player cannot replace the campaign cover (403)', is403(await linkTo(player.token, camp.id, 'Campaign')));
check('Media link upload: outsider refused (403)', is403(await linkTo(outsider.token, camp.id, 'Campaign')));
check('Media link upload: GM sets the cover', (await linkTo(gm.token, camp.id, 'Campaign')) === 200);
// The file of a pin (image, PDF): the players open it, nobody else.
const pinForm = new FormData();
pinForm.append('file', new Blob([PNG], { type: 'image/png' }), 'plan.png');
pinForm.append('entityId', note.id);
pinForm.append('entityType', 'MapPin');
const pinFile = await (await fetch(`${BASE}/media/upload/file`, { method: 'POST', headers: { Authorization: `Bearer ${gm.token}` }, body: pinForm })).json();
const pinFileId = pinFile.id ?? pinFile.media?.id;
check('Pin file: a player of the campaign reads it', (await st('GET', `/media/file/${pinFileId}`, player.token)) === 200);
check('Pin file: outsider refused', is403(await st('GET', `/media/file/${pinFileId}`, outsider.token)));

// --- worlds ---
check('World update: outsider refused even when spoofing owner', is403(await st('PUT', '/world', outsider.token, { id: world.id, name: 'pwned', description: 'd', owner: { id: outsider.user.id } })));
check('World name unchanged', (await must('GET', `/world/${world.id}`, gm.token)).name === 'W');
const spoofed = await must('POST', '/world', outsider.token, { name: 'Spoof', description: 'd', owner: { id: gm.user.id } });
check('World create: owner comes from JWT, not body', is403(await st('GET', `/world/${spoofed.id}`, gm.token)));

// --- permission denials are 403, never 401 (the front logs the user out on 401) ---
check('Campaign status change by player: 403 not 401', (await st('PUT', `/campaign/${camp.id}/status`, player.token, { status: 'Paused' })) === 403);
check('Campaign update by player: 403 not 401', (await st('PUT', '/campaign', player.token, { id: camp.id, name: 'x', worldId: world.id, world: { id: world.id }, tags: '', gameSystemKey: 'simple-jdr' })) === 403);
check('Campaign on a foreign world: 403 not 401', (await st('POST', '/campaign', gm.token, { name: 'x', world: { id: fWorld.id }, worldId: fWorld.id, tags: '', gameSystemKey: 'simple-jdr' })) === 403);

// --- export / lore / timeline / combat ---
check('Map export: player refused', is403(await st('GET', `/campaign/${camp.id}/maps/export`, player.token)));
check('Lore read: outsider refused', is403(await st('GET', `/world/${world.id}/lore`, outsider.token)));
check('Timeline read: outsider refused', is403(await st('GET', `/world/${world.id}/timeline`, outsider.token)));
check('Combat read: outsider refused', is403(await st('GET', `/campaign/${camp.id}/combat`, outsider.token)));
// Combat: a session is only reachable through its own campaign, and joined tokens must come from it.
await must('POST', `/token/${fChar.id}/${fStageId}`, admin.token, { positionX: 0, positionY: 0, rotation: 0 });
const fToken = (await must('GET', `/token/all/stage/${fStageId}`, admin.token))[0];
const fight = await must('POST', `/campaign/${camp.id}/combat`, gm.token, {});
const fFight = await must('POST', `/campaign/${fCamp.id}/combat`, admin.token, {});
const join = (token, campaignId, sessionId, tokenId) => st('POST', `/campaign/${campaignId}/combat/${sessionId}/join`, token, { tokenId, initiative: 10 });
check('Combat start: player refused', is403(await st('POST', `/campaign/${camp.id}/combat`, player.token, {})));
check('Combat join with a foreign campaign token: GM refused', (await join(gm.token, camp.id, fight.id, fToken.id)) === 404);
check('Combat join with NPC token: player refused', is403(await join(player.token, camp.id, fight.id, npcToken.id)));
check('Combat join with own token: player allowed', (await join(player.token, camp.id, fight.id, pcToken.id)) === 200);
// The server rolls the initiative (a value sent is ignored): check the placement rule, not the values.
const afterJoin = (await must('POST', `/campaign/${camp.id}/combat/${fight.id}/join`, gm.token, { tokenId: npcToken.id, initiative: 20 })).session;
const byOrder = [...afterJoin.participants].sort((a, b) => a.order - b.order);
check('Combat join response: orders 0..n-1, higher initiative first, no duplicate',
  byOrder.map((p) => p.order).join('') === '01' && byOrder[0].initiative >= byOrder[1].initiative, JSON.stringify(byOrder.map((p) => [p.name, p.initiative, p.order])));
check('Combat join twice with the same token: refused', (await join(player.token, camp.id, fight.id, pcToken.id)) === 409);
check('Combat join through another campaign route: refused', [403, 404].includes(await join(player.token, fCamp.id, fight.id, pcToken.id)));
check('Combat session of another campaign via own route: GM refused', (await st('POST', `/campaign/${camp.id}/combat/${fFight.id}/next-turn`, gm.token)) === 404);
check('Combat add participant with foreign character: refused', (await st('POST', `/campaign/${camp.id}/combat/${fight.id}/participants`, gm.token, { characterId: fChar.id, name: 'x', initiative: 1, currentHp: 1, maxHp: 1, hpVisible: true })) === 400);
// HP hidden from players (combat setting): the GMs' group gets them, the players' group never does.
{
  const before = (await must('GET', '/campaign/all', gm.token)).owned.find((c) => c.id === camp.id).settingsJson;
  const kept = before ? JSON.parse(before) : {};
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { ...kept, combat: { ...(kept.combat ?? {}), initiativeMode: kept.combat?.initiativeMode ?? 'auto', showHpToPlayers: false } });
  const npcP = afterJoin.participants.find((p) => p.tokenId === npcToken.id);
  const mark = cGm.events.length; const markPl = cPl2.events.length;
  await must('POST', `/campaign/${camp.id}/combat/${fight.id}/hp`, gm.token, { participantIds: [npcP.id], amount: 1, kind: 'damage' });
  await sleep(400);
  const lastOf = (c, from) => c.events.slice(from).filter((e) => e.ev === 'CombatSessionUpdated').map((e) => e.args[1]).pop();
  const npcIn = (sess) => sess?.participants.find((p) => p.id === npcP.id);
  check('Combat HP hidden: GM connection gets the NPC HP', npcIn(lastOf(cGm, mark))?.maxHp > 0, JSON.stringify(npcIn(lastOf(cGm, mark))));
  check('Combat HP hidden: player connection gets no NPC HP', npcIn(lastOf(cPl2, markPl)) && npcIn(lastOf(cPl2, markPl)).maxHp === 0 && npcIn(lastOf(cPl2, markPl)).currentHp === 0,
    JSON.stringify(npcIn(lastOf(cPl2, markPl))));
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, kept);
}
await must('DELETE', `/campaign/${camp.id}/combat/${fight.id}`, gm.token);
await must('DELETE', `/campaign/${fCamp.id}/combat/${fFight.id}`, admin.token);

// ---------- campaign status ----------
// Map actions need Active; character edits are allowed in Preparation, refused in Paused / Ended. GM never blocked.
const setStatus = (status) => must('PUT', `/campaign/${camp.id}/status`, gm.token, { status });
const movePc = (token) => st('PUT', '/token', token, { ...pcToken, positionX: 120 });
const editPcSheet = () => st('PUT', `/character/${pc.id}/sheet`, player.token, { pvCurrent: 10 });
// Sheet edits are off for players by default: turn them on so only the status can refuse.
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true } });
check('Active: player can edit own sheet', (await editPcSheet()) === 200);
await setStatus('Paused');
check('Paused: player cannot move own token', is403(await movePc(player.token)));
check('Paused: player cannot open a door', is403(await st('PUT', `/map/stage/${stageId}/walls/${door.id}`, player.token, { ...door, isDoorOpen: false })));
check('Paused: player cannot edit own sheet', is403(await editPcSheet()));
check('Paused: player cannot add inventory', is403(await st('POST', `/character/${pc.id}/inventory`, player.token, { name: 'Rope', quantity: 1 })));
check('Paused: exploration save still allowed', (await st('POST', '/exploration-history/save', player.token, explo(pc.id))) === 200);
check('Paused: GM can still move the token', (await movePc(gm.token)) === 200);
await setStatus('Preparation');
check('Preparation: player cannot move own token', is403(await movePc(player.token)));
check('Preparation: player can edit own sheet', (await editPcSheet()) === 200);
await setStatus('Ended');
check('Ended: player cannot move own token', is403(await movePc(player.token)));
await setStatus('Active');
check('Active again: player can move own token', (await movePc(player.token)) === 200);
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { permissions: { playersCanMoveTokens: false, playersCanRollDice: true, playersCanEditCharacters: true } });
check('Setting off: player cannot move own token', is403(await movePc(player.token)));
check('Setting off: GM can move it', (await movePc(gm.token)) === 200);
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true } });

// ---------- weather shared by a map's levels reaches viewers and GMs ----------
{
  await must('POST', `/map/stage/${mapId}`, gm.token, { name: 'Up', width: 0, height: 0, level: 1 });
  const upper = (await must('GET', `/map/${camp.id}/all`, gm.token)).find((m) => m.id === mapId).stages.find((s) => s.level === 1);
  const mapRow = (await must('GET', `/map/${camp.id}/all`, gm.token)).find((m) => m.id === mapId);
  // Stairs on the level that will be copied: its broadcast copy must keep them (before, it came with none).
  const stairs = await must('POST', `/map/stage/${stageId}/portals`, gm.token, { posX: 10, posY: 10, targetStageId: upper.id, targetX: 0, targetY: 0, label: 'Stairs', icon: 'mdi-stairs' });
  await must('PUT', '/map/save/config', gm.token, { id: mapId, name: mapRow.name, description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id }, syncWeather: true, syncFromStageId: stageId });
  await must('PUT', `/map/stage/${upper.id}/weather`, gm.token, { weatherType: 'rain_light', weatherIntensity: 0.6, windAngle: null });
  await sleep(500);
  check('Level sync: player on the other level gets its new weather', received(cPl2, 'StageUpdated', (a) => a[0] === stageId && a[1].weatherType === 'rain_light').length >= 1);
  check('Level sync: GM gets it without being on that level', received(cGm, 'StageUpdated', (a) => a[0] === stageId && a[1].weatherType === 'rain_light').length >= 1);
  check('Level sync: the copied level keeps its stairs in the broadcast',
    received(cGm, 'StageUpdated', (a) => a[0] === stageId && a[1].weatherType === 'rain_light').every((e) => (e.args[1].portals ?? []).some((p) => p.id === stairs.id)));
  await must('DELETE', `/map/stage/${stageId}/portals/${stairs.id}`, gm.token);
  await must('PUT', '/map/save/config', gm.token, { id: mapId, name: mapRow.name, description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id }, syncWeather: false });
  await must('DELETE', `/map/stage/${upper.id}`, gm.token);
}

// ---------- character notes: a private note never reaches another player's socket ----------
{
  const N = (id) => `/character/${id}/notes?campaignId=${camp.id}`;
  const SECRET_NOTE = 'GM-PRIVATE-NOTE-' + Date.now();
  const gmNote = (await must('POST', N(npc.id), gm.token, { title: SECRET_NOTE, content: SECRET_NOTE, isShared: false }, 'gm-client')).note;
  await sleep(400);
  check('Notes: private GM note reaches the GM socket', received(cGm, 'CharacterNoteSaved', (a) => a[1].id === gmNote.id).length === 1);
  check('Notes: private GM note never reaches the player socket', !rawPayloads(cPl2).includes(SECRET_NOTE));
  const plNote = (await must('POST', N(pc.id), player.token, { title: 'Mes soupçons', content: '<p>Le maire ment</p>', isShared: false })).note;
  await sleep(400);
  check('Notes: player private note reaches the GM socket', received(cGm, 'CharacterNoteSaved', (a) => a[1].id === plNote.id).length === 1);
  check('Notes: player cannot write on an NPC (403)', is403(await st('POST', N(npc.id), player.token, { title: 'x', isShared: true })));
  check('Notes: outsider cannot read (403)', is403(await st('GET', N(pc.id), outsider.token)));
  check('Notes: player cannot change the GM note (403)', is403(await st('PUT', `/character/notes/${gmNote.id}`, player.token, { title: 'x' })));
  check('Notes: player cannot delete the GM note (403)', is403(await st('DELETE', `/character/notes/${gmNote.id}`, player.token)));
  const npcForPlayer = await must('GET', N(npc.id), player.token);
  check('Notes: REST list hides the GM private note from the player', !npcForPlayer.some((n) => n.id === gmNote.id));
  check('Notes: GM reads the player private note', (await must('GET', N(pc.id), gm.token)).some((n) => n.id === plNote.id));
  await must('PUT', `/character/notes/${gmNote.id}`, gm.token, { title: 'Shared now', content: 'ok', isShared: true }, 'gm-client');
  await sleep(400);
  check('Notes: made shared, the player gets it', received(cPl2, 'CharacterNoteSaved', (a) => a[1].id === gmNote.id && a[1].isShared).length === 1);
  const SECRET2 = 'PRIVATE-AGAIN-' + Date.now();
  await must('PUT', `/character/notes/${gmNote.id}`, gm.token, { title: SECRET2, content: SECRET2, isShared: false }, 'gm-client');
  await sleep(400);
  check('Notes: made private again, the player drops it without its content',
    received(cPl2, 'CharacterNoteDeleted', (a) => a[2] === gmNote.id).length >= 1 && !rawPayloads(cPl2).includes(SECRET2));
  await must('DELETE', `/character/notes/${plNote.id}`, player.token);
  await must('DELETE', `/character/notes/${gmNote.id}`, gm.token);
}

// ---------- membership changes reach open games ----------
await must('PUT', '/campaign/player/profile', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, color: '#112233', pronouns: 'iel' });
await sleep(500);
check('Members: profile change broadcast to the campaign',
  received(cGm, 'CampaignPlayersChanged', (a) => a[0] === camp.id).length >= 1 && received(cPl2, 'CampaignPlayersChanged', (a) => a[0] === camp.id).length >= 1);
await must('PUT', '/campaign/player/role', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Observer' });
await sleep(800);
check('Members: new role closes the player\'s campaign connection (rejoins with it)', cPl2.conn.state !== 'Connected');
check('Members: the player is told their role changed', received(cPl2, 'CampaignRoleChanged', (a) => a[0] === camp.id).length === 1);
check('Members: the GM connection stays open', cGm.conn.state === 'Connected');
await must('PUT', '/campaign/player/role', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
const cPl3 = await connect(player.token, 'player-3');
await tryInvoke(cPl3, 'JoinCampaign', camp.id);
await tryInvoke(cPl3, 'JoinStage', stageId);
await must('DELETE', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id });
await sleep(900);
check('Removed: the open game is told', received(cPl3, 'CampaignAccessRevoked', (a) => a[0] === camp.id).length === 1);
check('Removed: its connection to the campaign is closed', cPl3.conn.state !== 'Connected');
const cPl4 = await connect(player.token, 'player-4');
check('Removed: cannot rejoin the campaign or its level',
  (await tryInvoke(cPl4, 'JoinCampaign', camp.id)) !== null && (await tryInvoke(cPl4, 'JoinStage', stageId)) !== null);
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
await cPl4.conn.stop();

// ---------- removed debug endpoint ----------
const dbg = await http('POST', `/debugRealtime/delete?stageId=${stageId}&tokenId=x`, null);
check('Debug endpoint removed', dbg.status === 404 || dbg.status === 405, `status ${dbg.status}`);

for (const c of [cGm, cPl2, cOut]) await c.conn.stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
