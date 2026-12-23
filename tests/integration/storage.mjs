// Disk space per account: what counts, the limit, making room, and files deleted with what they belong to.
//
// Runs on the same backend as the other suites, in any position (it makes its own accounts and puts the settings back).
import { deflateSync } from 'node:zlib';

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const MB = 1024 * 1024;
const KB = 1024;
const run = Date.now().toString(36);
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(method, path, token, body, lang = 'fr-FR') {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'Accept-Language': lang, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
async function must(method, path, token, body) {
  let r = await http(method, path, token, body);
  while (r.status === 429) { console.log(`  (${path} rate limited, waiting 20s)`); await sleep(20000); r = await http(method, path, token, body); }
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
async function form(path, token, blob, name, fields = {}, lang = 'fr-FR') {
  const f = new FormData();
  f.append('file', blob, name);
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  const res = await fetch(BASE + path, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Accept-Language': lang }, body: f });
  return { status: res.status, data: await res.json().catch(() => null) };
}
// Sounds are kept as they are: their size is known to the byte.
const sound = (bytes) => new Blob([new Uint8Array(bytes)], { type: 'audio/mpeg' });
const send = (user, folderId, bytes, lang) => form('/media/upload', user.token, sound(bytes), 'son.mp3', { folderId }, lang);
const usage = (user) => must('GET', '/storage', user.token);
const used = async (user) => (await usage(user)).usedBytes;
const readable = async (user, id, query = '') =>
  (await fetch(`${BASE}/media/file/${id}${query}`, { headers: { Authorization: `Bearer ${user.token}` } }));

/** A noisy PNG: its size does not shrink to nothing. */
function png(size) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  let seed = 7;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let i = 0; i < raw.length; i++) raw[i] = i % (size * 3 + 1) === 0 ? 0 : (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16;
  return new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))], { type: 'image/png' });
}

/** A ZIP without compression. */
function zip(entries) {
  const crcOf = (buf) => { let c = 0xffffffff; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return (c ^ 0xffffffff) >>> 0; };
  const parts = []; const central = []; let offset = 0;
  for (const { name, data } of entries) {
    const n = Buffer.from(name); const d = Buffer.from(data);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); common.writeUInt32LE(crcOf(d), 10); common.writeUInt32LE(d.length, 14); common.writeUInt32LE(d.length, 18); common.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), common, n, d]);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(offset, 10);
    central.push(Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), common, tail, n]));
    parts.push(local); offset += local.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.set([0x50, 0x4b, 5, 6]); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return new Blob([...parts, dir, end], { type: 'application/zip' });
}

// ---------- setup ----------
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
async function account(name) {
  await must('POST', '/auth/register', admin.token, {
    pseudo: `${name}-${run}`, password: PWD, firstName: 'S', lastName: 'T', email: `${name}-${run}@test.local`,
    roles: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }],
  });
  const { token, user } = await must('POST', '/auth/login', null, { pseudo: `${name}-${run}`, password: PWD });
  return { token, id: user.id };
}
async function campaign(user, label) {
  const world = await must('POST', '/world', user.token, { name: `${label}-${run}`, description: 'd', owner: { id: user.id } });
  const camp = await must('POST', '/campaign', user.token, { name: label, description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
  await must('POST', '/map', user.token, { name: 'Carte', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
  const map = (await must('GET', `/map/${camp.id}/all`, user.token))[0];
  return { id: camp.id, worldId: world.id, mapId: map.id, stage: map.stages[0] };
}
const folder = async (user, entityId, entityType, parentId = null) =>
  (await must('POST', '/media/folder', user.token, { entityId, entityType, name: 'Fichiers', parentId })).folder.id;
const playSound = (user, camp, fileId) => must('PUT', '/map/stage/save/config', user.token, { ...camp.stage, ambientAudioFileId: fileId });

const before = await must('GET', '/admin/settings', admin.token);
const gm = await account('st-gm');
const guest = await account('st-guest');

// ---------- settings ----------
await must('PUT', '/admin/settings', admin.token, { accountStorageLimitMb: 0 });
check('No limit: said as such', (await usage(gm)).limitBytes === null, JSON.stringify(await usage(gm)));
check('Limit: refused below zero and beyond 1 TB (400)', (await http('PUT', '/admin/settings', admin.token, { accountStorageLimitMb: -1 })).status === 400
  && (await http('PUT', '/admin/settings', admin.token, { accountStorageLimitMb: 2 * MB })).status === 400);
const limited = await must('PUT', '/admin/settings', admin.token, { accountStorageLimitMb: 1 });
check('Limit of the instance: saved, the rest unchanged', limited.accountStorageLimitMb === 1 && limited.openRegistration === before.openRegistration, JSON.stringify(limited));
if (before.mailConfigured) {
  await must('PUT', '/admin/settings', admin.token, { openRegistration: false, accountStorageLimitMb: 0 });
  check('Open registration without a limit: 250 MB set', (await must('PUT', '/admin/settings', admin.token, { openRegistration: true })).accountStorageLimitMb === 250);
  check('Open registration: the admin may still remove the limit', (await must('PUT', '/admin/settings', admin.token, { accountStorageLimitMb: 0 })).accountStorageLimitMb === 0);
  await must('PUT', '/admin/settings', admin.token, { openRegistration: before.openRegistration, accountStorageLimitMb: 1 });
}
check('Usage: refused without an account (401)', (await http('GET', '/storage')).status === 401);
check('Instance: a player sees neither its space nor another limit (403)', (await http('GET', '/admin/storage', gm.token)).status === 403
  && (await http('PUT', `/admin/users/${gm.id}/storage`, gm.token, { limitMb: 0 })).status === 403);

// ---------- the limit ----------
const camp = await campaign(gm, 'Espace');
const mapFolder = await folder(gm, camp.mapId, 'Map');
const first = await send(gm, mapFolder, 600 * KB);
check('Upload: counted to the byte', first.status === 200 && (await used(gm)) === 600 * KB, `${first.status} ${await used(gm)}`);
const refused = await send(gm, mapFolder, 600 * KB);
check('Too much: refused (413), with the figures', refused.status === 413 && refused.data?.message.includes('demande 1 Mo, il vous reste 0 Mo sur 1 Mo'), JSON.stringify(refused.data));
const refusedEn = await send(gm, mapFolder, 600 * KB, 'en-US');
check('Too much: said in English', refusedEn.data?.message.startsWith('Not enough space: this upload needs 1 MB'), JSON.stringify(refusedEn.data));
check('Too much: nothing recorded', (await usage(gm)).fileCount === 1 && (await used(gm)) === 600 * KB);
const together = await Promise.all([1, 2, 3, 4].map(() => send(gm, mapFolder, 300 * KB)));
check('Four at once, room for one: only one goes through', together.filter((r) => r.status === 200).length === 1 && (await used(gm)) === 900 * KB, together.map((r) => r.status).join());

await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 3 });
check('Limit of the account: wins over the instance', (await usage(gm)).limitBytes === 3 * MB);
const picture = await form('/media/upload', gm.token, png(500), 'image.png', { folderId: mapFolder });
const [full, thumb] = await Promise.all(['', '?thumbnail=true'].map(async (q) => (await (await readable(gm, picture.data.id, q)).arrayBuffer()).byteLength));
check('Image: what it takes on the disk, thumbnail included', full > 0 && thumb > 0 && (await used(gm)) === 900 * KB + full + thumb, `${full} + ${thumb}`);
check('Limit of the account: 0 = none, null = the instance again', (await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 0 })).storageLimitMb === 0
  && (await usage(gm)).limitBytes === null
  && (await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: null })).storageLimitMb === null && (await usage(gm)).limitBytes === MB);
check('Limit of the account: invalid refused (400), unknown account (404)', (await http('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: -5 })).status === 400
  && (await http('PUT', '/admin/users/99999999-9999-9999-9999-999999999999/storage', admin.token, { limitMb: 5 })).status === 404);
check('Super admin: never limited', (await usage(admin)).limitBytes === null);
const row = (await must('GET', '/admin/users', admin.token)).find((u) => u.id === gm.id);
check('Admin: space of each account in the list', row.storageUsedBytes === (await used(gm)) && row.storageLimitMb === null, JSON.stringify(row));
const instance = await must('GET', '/admin/storage', admin.token);
check('Admin: space of the instance and of the disk', instance.usedBytes >= row.storageUsedBytes && instance.freeBytes > 0 && instance.reserveBytes > 0, JSON.stringify(instance));

// ---------- making room ----------
const largest = await must('GET', '/storage/files', gm.token);
check('Largest files first, without their path', largest.length === 3 && largest[0].size >= largest[1].size && largest[1].size >= largest[2].size && !('path' in largest[0]), JSON.stringify(largest[0]));
check('Largest files: only one\'s own', (await must('GET', '/storage/files', guest.token)).length === 0);
await must('DELETE', `/media/file/${picture.data.id}`, gm.token);
check('File deleted: its space is back', (await used(gm)) === 900 * KB);
const sub = await folder(gm, camp.mapId, 'Map', mapFolder);
await send(gm, sub, 50 * KB);
await must('DELETE', `/media/folder/${mapFolder}`, gm.token);
check('Folder deleted: its space is back, subfolders included', (await used(gm)) === 0, `${await used(gm)}`);

const cover = (bytes) => form('/media/upload/file', gm.token, sound(bytes), 'c.mp3', { entityId: camp.id, entityType: 'Campaign' });
check('Replaced file: the old one makes room', (await cover(900 * KB)).status === 200 && (await cover(800 * KB)).status === 200 && (await used(gm)) === 800 * KB, `${await used(gm)}`);
const kept = (await must('GET', '/storage/files', gm.token))[0];
check('Replacement too big: refused, the old one stays', (await cover(1100 * KB)).status === 413 && (await readable(gm, kept.id)).status === 200);

// A file used as a cover can be deleted (the cover goes with it).
await must('PUT', '/campaign', gm.token, { ...(await must('GET', `/campaign/${camp.id}`, gm.token)), coverMediaFileId: kept.id });
check('File used as a cover: can be deleted', (await http('DELETE', `/media/file/${kept.id}`, gm.token)).status === 200 && (await used(gm)) === 0);

// ---------- import ----------
await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 0 });
const soundFile = (await send(gm, await folder(gm, camp.mapId, 'Map'), 700 * KB)).data.id;
await playSound(gm, camp, soundFile);
const archive = await (await fetch(`${BASE}/campaign/${camp.id}/maps/export`, { headers: { Authorization: `Bearer ${gm.token}` } })).blob();
const importZip = (user, campaignId, blob) => form(`/campaign/${campaignId}/maps/import`, user.token, blob, 'maps.zip');
await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 1 });
const mapsBefore = (await must('GET', `/map/${camp.id}/all`, gm.token)).length;
const tooBig = await importZip(gm, camp.id, archive);
check('Import too big once unpacked: refused (413), nothing imported', tooBig.status === 413 && (await used(gm)) === 700 * KB
  && (await must('GET', `/map/${camp.id}/all`, gm.token)).length === mapsBefore, `${tooBig.status} ${JSON.stringify(tooBig.data)}`);
await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 2 });
const imported = await importZip(gm, camp.id, archive);
check('Import that fits: counted', imported.status === 200 && (await used(gm)) === 1400 * KB, `${imported.status} ${await used(gm)}`);
const stageId = '11111111-aaaa-4aaa-8aaa-111111111111'; const mapId = '22222222-aaaa-4aaa-8aaa-222222222222'; const pageId = '33333333-aaaa-4aaa-8aaa-333333333333';
const page = zip([
  { name: 'manifest.json', data: JSON.stringify({ version: '1.0', exportedAt: new Date().toISOString(), maps: [mapId] }) },
  { name: 'data/maps.json', data: JSON.stringify([{ id: mapId, name: 'Piège', description: '', gridSize: 50, showGrid: true, syncWeather: false, syncDayNight: false }]) },
  { name: 'data/stages.json', data: JSON.stringify([{ ...camp.stage, id: stageId, mapId, mediaFileId: pageId, ambientAudioFileId: null }]) },
  { name: 'media/index.json', data: JSON.stringify({ [pageId]: { filename: `${pageId}.html`, mimeType: 'text/html', name: 'page.html' } }) },
  { name: `media/${pageId}.html`, data: '<script>alert(1)</script>' },
]);
const trap = await importZip(gm, camp.id, page);
check('Import: a web page hidden among the images is left out', trap.status === 200 && trap.data.mediaFilesImported === 0, `${trap.status} ${JSON.stringify(trap.data)}`);

// ---------- deleted with what they belong to ----------
await must('PUT', `/admin/users/${gm.id}/storage`, admin.token, { limitMb: 0 });
const other = await campaign(gm, 'Autre');
const campFolder = await folder(gm, camp.id, 'Campaign');
const starred = (await send(gm, campFolder, 10 * KB)).data.id;
await must('PUT', `/media/file/${starred}/resource`, gm.token, true);
const elsewhere = (await send(gm, campFolder, 20 * KB)).data.id;
await playSound(gm, other, elsewhere);
await send(gm, campFolder, 40 * KB);
await cover(80 * KB);
const hero = (await must('POST', '/character', gm.token, { name: 'Héros', type: { id: (await must('GET', `/characterType/campaign/${camp.id}`, gm.token))[0].id }, campaign: { id: camp.id } })).dto.id;
await send(gm, await folder(gm, hero, 'Character'), 160 * KB);
await must('DELETE', `/campaign/${camp.id}`, gm.token);
check('Campaign deleted: its files too, but for resources and files used elsewhere', (await used(gm)) === 30 * KB, `${(await used(gm)) / KB} KB`);
check('Kept files: still readable', (await readable(gm, starred)).status === 200 && (await readable(gm, elsewhere)).status === 200);

const mapFile = (await send(gm, await folder(gm, other.mapId, 'Map'), 5 * KB)).status;
await must('DELETE', `/map/${other.mapId}`, gm.token);
check('Map deleted: its files too', mapFile === 200 && (await used(gm)) === 30 * KB, `${(await used(gm)) / KB} KB`);
const worldFile = (await send(gm, await folder(gm, other.worldId, 'World'), 7 * KB)).status;
await must('DELETE', `/world/${other.worldId}`, gm.token);
check('World deleted: its files too', worldFile === 200 && (await used(gm)) === 30 * KB, `${(await used(gm)) / KB} KB`);

// ---------- account deleted ----------
const table = await campaign(gm, 'Table');
await must('POST', '/campaign/player', gm.token, { idCampaign: table.id, idPlayer: guest.id, role: 'GameMaster' });
const guestFile = (await send(guest, await folder(guest, table.mapId, 'Map'), 100 * KB)).data.id;
const guestCamp = await campaign(guest, 'Chez moi');
const guestOwn = (await send(guest, await folder(guest, guestCamp.mapId, 'Map'), 200 * KB)).data.id;
check('Guest GM: files count for whoever sent them', (await used(guest)) === 300 * KB && (await used(gm)) === 30 * KB);
const total = (await must('GET', '/admin/storage', admin.token)).usedBytes;
const gone = await http('DELETE', `/admin/users/${guest.id}`, admin.token);
check('Account with files: can be deleted (204)', gone.status === 204, `${gone.status} ${JSON.stringify(gone.data)}`);
check('Account deleted: what it gave to a table stays, for the owner of the world', (await readable(gm, guestFile)).status === 200 && (await used(gm)) === 130 * KB, `${(await used(gm)) / KB} KB`);
check('Account deleted: its own files are gone', (await readable(gm, guestOwn)).status === 403 && total - (await must('GET', '/admin/storage', admin.token)).usedBytes === 200 * KB);
await must('DELETE', `/media/file/${guestFile}`, gm.token);

await must('PUT', '/admin/settings', admin.token, { openRegistration: before.openRegistration, accountStorageLimitMb: before.accountStorageLimitMb });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
