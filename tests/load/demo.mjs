// Load of a demo instance: opens tables as visitors would, plays at all of them at once, and says how fast the server answers.
//
//   DEMO_URL=http://localhost:8095 TABLES=40 SECONDS=60 node tests/load/demo.mjs      (npm ci in frontend/ first)
//
// Each table: the GM and the player connected, cursors, a token moved every 3 s, dice every 8 s, the page opened again
// every 40 s. The instance needs enough tables: Demo__MaxTables, DEMO_READY_FR. Never against an instance people use.
import { createRequire } from 'node:module';

const signalR = createRequire(new URL('../../frontend/package.json', import.meta.url))('@microsoft/signalr');
const API = `${process.env.DEMO_URL ?? 'http://localhost:8095'}/api`;
const TABLES = Number(process.env.TABLES ?? 40);
const SECONDS = Number(process.env.SECONDS ?? 60);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const times = {};
const errors = {};

async function call(kind, method, path, token, body, from) {
  const start = performance.now();
  try {
    const res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(from ? { 'X-Forwarded-For': from } : {}) },
      body: body && JSON.stringify(body),
    });
    const data = await res.text();
    (times[kind] ??= []).push(performance.now() - start);
    if (res.status >= 300) throw new Error(`${res.status}`);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    const key = `${kind}: ${e.message}`;
    errors[key] = (errors[key] ?? 0) + 1;
    return null;
  }
}

async function openTable(i) {
  // One visitor per address, as the limit is per address.
  const table = await call('start', 'POST', '/demo/start', null, { language: 'fr' }, `10.9.${i >> 8}.${i & 255}`);
  if (!table) return null;
  const maps = await call('maps', 'GET', `/map/${table.campaignId}/all`, table.gameMaster.token);
  const stage = maps.flatMap((m) => m.stages).find((s) => s.isActive) ?? maps[0].stages[0];
  const seats = [];
  for (const seat of [table.gameMaster, table.player]) {
    const hub = new signalR.HubConnectionBuilder()
      .withUrl(`${API}/hubs/game?access_token=${encodeURIComponent(seat.token)}&clientId=${crypto.randomUUID()}`)
      .configureLogging(signalR.LogLevel.None).build();
    hub.on('CursorMoved', () => { received++; });
    await hub.start();
    await hub.invoke('JoinCampaign', table.campaignId);
    await hub.invoke('JoinStage', stage.id);
    seats.push({ token: seat.token, hub });
  }
  const tokens = await call('tokens', 'GET', `/token/all/stage/${stage.id}`, seats[0].token);
  return { id: table.campaignId, stage, seats, tokens };
}

let received = 0;
async function play(table, until) {
  const every = async (ms, work) => { await sleep(Math.random() * ms); while (Date.now() < until) { await work(); await sleep(ms); } };
  const [gm, player] = table.seats;
  await Promise.all([
    ...table.seats.map((s) => every(100, () => s.hub.send('SendCursor', table.stage.id, Math.random() * 1800, Math.random() * 1400).catch(() => {}))),
    every(3000, () => {
      const t = table.tokens[Math.floor(Math.random() * table.tokens.length)];
      return call('move', 'PUT', '/token', gm.token, { id: t.id, positionX: 100 * Math.floor(Math.random() * 17), positionY: 100 * Math.floor(Math.random() * 13), rotation: 0 });
    }),
    every(8000, () => call('dice', 'POST', '/chat', player.token, { content: '/r 1d20+5', campaignId: table.id })),
    every(40_000, async () => {
      await call('reopen', 'GET', `/campaign/${table.id}`, gm.token);
      await call('reopen', 'GET', `/character/all/campaign/${table.id}`, gm.token);
      await call('reopen', 'GET', `/map/${table.id}/all`, gm.token);
    }),
  ]);
}

const opened = performance.now();
const tables = [];
for (let i = 0; i < TABLES; i += 5) tables.push(...await Promise.all(Array.from({ length: Math.min(5, TABLES - i) }, (_, k) => openTable(i + k))));
const open = tables.filter(Boolean);
console.log(`${open.length} of ${TABLES} tables open in ${((performance.now() - opened) / 1000).toFixed(1)} s`);
for (const k of Object.keys(times)) times[k] = [];
received = 0;
await Promise.all(open.map((t) => play(t, Date.now() + SECONDS * 1000)));
for (const [kind, list] of Object.entries(times)) {
  if (!list.length) continue;
  list.sort((a, b) => a - b);
  const at = (q) => Math.round(list[Math.min(list.length - 1, Math.floor(list.length * q))]);
  console.log(`${kind.padEnd(8)} ${String(list.length).padStart(6)} requests   median ${at(0.5)} ms   95% ${at(0.95)} ms   worst ${at(1)} ms`);
}
console.log(`cursors received: ${Math.round(received / SECONDS)} per second`);
console.log('errors:', Object.keys(errors).length ? errors : 'none');
await Promise.all(open.flatMap((t) => t.seats.map((s) => s.hub.stop())));
process.exit(open.length === TABLES && !Object.keys(errors).length ? 0 : 1);
