// Demo instance: a table per visitor, what is refused there, and tables deleted when their time is up.
//
// Needs an API of its own, on an empty database: Demo__Enabled=true, Demo__TableMinutes=2, Demo__IdleMinutes=1,
// Demo__StartsPerHour=2, Demo__MaxTables=2, Bootstrap__Token=bootstrap, Proxy__TrustForwardedHeaders=true,
// Instance__LegalUrl=https://example.org/legal, Instance__PrivacyUrl=javascript:alert(1). Takes about three minutes.
import { Client } from '../../docs/demo/seed.mjs';
import { prepareTable } from '../../docs/demo/table.mjs';

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5098/api';
const PWD = 'Test-Password-123!';
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(method, path, { token, body, from, lang = 'fr' } = {}) {
  const form = body instanceof FormData;
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Accept-Language': lang, ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(from ? { 'X-Forwarded-For': from } : {}) },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const start = (language, from) => http('POST', '/demo/start', { body: { language }, from });

// --- The administrator, and an ordinary account ---
const guest = new Client(BASE, 'fr');
await guest.post('/auth/bootstrap', { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'Ada', lastName: 'Min', email: 'admin@example.org' });
const admin = await guest.login('admin', PWD);
await admin.post('/auth/register', { pseudo: 'keeper', password: PWD, firstName: 'K', lastName: 'R', email: 'keeper@example.org', roles: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }] });
const keeper = await guest.login('keeper', PWD);

const status = await http('GET', '/demo/status');
check('status is public', status.status === 200 && status.data.enabled === true && status.data.tableMinutes === 2 && status.data.idleMinutes === 1);
const links = (await http('GET', '/instance/links')).data;
check('legal pages: the given address, also for French when it has none of its own', links.legal.en === 'https://example.org/legal' && links.legal.fr === links.legal.en, JSON.stringify(links));
check('an address that is not a web page is left out', links.privacy.en === null && links.privacy.fr === null);
check('no table ready: full, and it says so', (await start('fr', '1.0.0.1')).status === 409);
check('the pool is for the administrator', (await http('GET', '/demo/tables', { token: keeper.token })).status === 403 && (await http('GET', '/demo/tables')).status === 401);
check('a setup session is for the administrator', (await http('POST', '/demo/session', { token: keeper.token, body: { pseudo: 'keeper' } })).status === 403);
check('an ordinary account never becomes a demo account', (await http('POST', '/demo/session', { token: admin.token, body: { pseudo: 'keeper' } })).status === 400);
check('the administrator account neither', (await http('POST', '/demo/session', { token: admin.token, body: { pseudo: 'admin' } })).status === 400);

// --- Tables ---
const t0 = Date.now();
const [first, second, english] = [await prepareTable(admin, 'fr'), await prepareTable(admin, 'fr'), await prepareTable(admin, 'en')];
console.log(`  three tables prepared in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
check('an ordinary account cannot be part of a table', (await http('POST', '/demo/tables', {
  token: admin.token, body: { language: 'fr', campaignId: first.campaign, gameMasterId: keeper.id, playerId: first.accountIds[1], accountIds: [keeper.id, first.accountIds[1]] },
})).status === 400);
const pool = await admin.get('/demo/tables');
check('the pool counts them per language', pool.ready.fr === 2 && pool.ready.en === 1 && pool.open === 0 && pool.max === 2, JSON.stringify(pool));

const a = await start('fr', '1.0.0.1');
const openedAt = Date.now();
check('a visitor gets a table without an account', a.status === 200 && a.data.campaignId === first.campaign && a.data.secondsLeft > 110 && a.data.secondsLeft <= 120, `${a.status}`);
const [gm, player] = [a.data.gameMaster.token, a.data.player.token];
const role = async (token) => (await http('GET', `/campaign/${first.campaign}/my-role`, { token })).data?.role;
check('one seat is the GM, the other a player', ['Owner', 'GameMaster'].includes(await role(gm)) && (await role(player)) === 'Player', `${await role(gm)} / ${await role(player)}`);
const b = await start('en', '1.0.0.2');
check('another visitor gets another table, in their language', b.status === 200 && b.data.campaignId === english.campaign);
check('and cannot open the first one', (await http('GET', `/campaign/${first.campaign}`, { token: b.data.gameMaster.token })).status === 403);
const full = await http('POST', '/demo/start', { body: { language: 'fr' }, from: '1.0.0.3', lang: 'en' });
check('too many tables in use: full, said in the visitor\'s language', full.status === 409 && full.data.message.startsWith('The demo is full'), full.data?.message);

// --- What visitors may not do ---
const { user } = a.data.gameMaster;
const file = () => { const f = new FormData(); f.append('file', new Blob([new Uint8Array(500)], { type: 'image/png' }), 'x.png'); f.append('folderId', crypto.randomUUID()); return f; };
const profile = { pseudo: 'moi', firstName: 'a', lastName: 'b', email: 'moi@example.org' };
for (const [name, method, path, body] of [
  ['upload a file', 'POST', '/media/upload', file()],
  ['upload to an item', 'POST', '/media/upload/file', file()],
  ['import maps', 'POST', `/campaign/${first.campaign}/maps/import`, file()],
  ['add a player', 'POST', '/campaign/player', { idCampaign: first.campaign, pseudo: b.data.gameMaster.user.pseudo, role: 'Player' }],
  ['make an invitation', 'POST', `/campaign/${first.campaign}/invite`, undefined],
  ['use an invitation', 'POST', '/campaign/join/abc', undefined],
  ['change their account', 'PUT', '/user/profile', profile],
  ['change their password', 'PUT', '/user/password', { currentPassword: PWD, newPassword: 'Another-Password-1!' }],
]) {
  const r = await http(method, path, { token: gm, body });
  check(`visitors cannot ${name}`, r.status === 403 && r.data.message.includes('démo'), `${r.status} ${r.data?.message}`);
}
for (const [name, path, body] of [
  ['ask for an account', '/auth/signup', { email: 'moi@example.org' }],
  ['ask for a password link', '/auth/forgot-password', { email: user.email }],
]) check(`visitors cannot ${name}`, (await http('POST', path, { body })).status === 403);
check('visitors have no administration', (await http('GET', '/admin/users', { token: gm })).status === 403);
check('the rest works: a message in the chat', (await http('POST', '/chat', { token: player, body: { content: 'Bonjour', campaignId: first.campaign } })).status === 200);

const chat = (content) => http('POST', '/chat', { token: b.data.player.token, body: { content, campaignId: english.campaign } });
const huge = await chat('x'.repeat(3 * 1024 * 1024));
check('a visitor cannot send a huge request', huge.status === 413, `${huge.status}`);
const burst = await Promise.all(Array.from({ length: 220 }, (_, i) => chat(`${i}`)));
const refused = burst.filter((r) => r.status === 429).length;
check('nor write without end: a burst passes, then it is held back', refused > 0 && refused < 120, `${refused} of 220 refused`);
check('the other table is not held back', (await http('POST', '/chat', { token: gm, body: { content: 'ok', campaignId: first.campaign } })).status === 200);

// --- Time up, or left ---
const files = (await http('GET', '/storage/files', { token: gm })).data;
const image = files?.[0]?.id ?? files?.files?.[0]?.id;
check('the table has its images', !!image && (await fetch(`${BASE}/media/file/${image}?access_token=${gm}`)).status === 200);
const filesBefore = (await admin.get('/admin/storage')).fileCount;
console.log('  waiting for the tables to end…');
// The first table says it is open, the English one is left.
const over = async (token) => (await http('GET', '/user/profile', { token })).status === 401;
const until = async (token, limit) => {
  let gone = false;
  while (!gone && Date.now() - openedAt < limit) { await sleep(3000); await http('POST', '/demo/alive', { token: player }); gone = await over(token); }
  return Math.round((Date.now() - openedAt) / 1000);
};
const leftAt = await until(b.data.gameMaster.token, 110_000);
check('a table that was left is given back early', leftAt >= 60 && leftAt < 110, `${leftAt} s`);
check('the one still open stays', !(await over(gm)));
const endedAt = await until(gm, 170_000);
check('time up: the visitor\'s session is over', endedAt >= 119 && endedAt < 170, `${endedAt} s`);
const fileCount = async () => (await admin.get('/admin/storage')).fileCount;
const deleted = async (ids) => { const left = (await admin.get('/admin/users')).map((u) => u.id); return ids.every((id) => !left.includes(id)); };
for (let i = 0; i < 15 && !(await deleted([...first.accountIds, ...english.accountIds])); i++) await sleep(3000);
check('their accounts are deleted', await deleted([...first.accountIds, ...english.accountIds]));
check('their images too: one table of three left', (await fileCount()) * 3 === filesBefore, `${filesBefore} -> ${await fileCount()}`);
check('the table still waiting is kept', !(await deleted(second.accountIds)) && (await admin.get('/demo/tables')).ready.fr === 1);
check('ordinary accounts are kept', (await http('GET', '/user/profile', { token: keeper.token })).status === 200);

// --- Starts per address: a refusal ("full") did not count ---
const c = await start('fr', '1.0.0.1');
check('room again: the waiting table is given', c.status === 200 && c.data.campaignId === second.campaign, `${c.status}`);
check('a third table within the hour: refused', (await start('fr', '1.0.0.1')).status === 429);
check('another address is not held back', (await start('fr', '1.0.0.9')).status === 409);

console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
