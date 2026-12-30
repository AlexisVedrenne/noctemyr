// Shortcut bar: saved per user, character and campaign; who may read and write it; what is refused.
//
// Same setup as access-control.mjs (throwaway database). It can run on an empty database or after
// the other suites: it bootstraps the SuperAdmin only if needed and uses its own pseudos.
//
//   node tests/integration/quick-actions.mjs        # from the repo root
const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const run = Date.now().toString(36);
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '  — ' + detail : ''}`);
};

async function http(method, path, token, body, lang = 'fr-FR') {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Accept-Language': lang, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* empty body */ }
  return { status: res.status, data };
}
async function must(...args) {
  const r = await http(...args);
  if (r.status >= 300) throw new Error(`${args[0]} ${args[1]} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

// ---------- setup ----------
const boot = await http('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
if (boot.status >= 300 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status}`);
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
const ROLES = { player: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }], gm: [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }] };
const account = async (key, role) => {
  const pseudo = `qa-${key}-${run}`;
  await must('POST', '/auth/register', admin.token, { pseudo, password: PWD, email: `${pseudo}@test.local`, firstName: 'Q', lastName: 'A', roles: ROLES[role] });
  return must('POST', '/auth/login', null, { pseudo, password: PWD });
};
const gm = await account('gm', 'gm');
const player = await account('player', 'player');
const other = await account('other', 'player');

const world = await must('POST', '/world', gm.token, { name: `QaW ${run}`, description: 'd', owner: { id: gm.user.id } });
const campaign = async (name, members) => {
  const c = await must('POST', '/campaign', gm.token, { name, description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
  for (const m of members) await must('POST', '/campaign/player', gm.token, { idCampaign: c.id, idPlayer: m.user.id, role: 'Player' });
  await must('PUT', `/campaign/${c.id}/status`, gm.token, { status: 'Active' });
  return c;
};
const camp = await campaign('Qa', [player, other]);
const elsewhere = await campaign('QaElsewhere', [other]);
const typeId = (await must('GET', '/characterType/mine', gm.token))[0].id;
const hero = (await must('POST', '/character', gm.token, { name: 'QaHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;

const url = (campaignId = camp.id, characterId = hero.id) => `/character/${characterId}/quick-actions?campaignId=${campaignId}`;
const read = (who, at = url()) => http('GET', at, who?.token);
const save = (who, list, at = url(), lang = undefined) => http('PUT', at, who?.token, list, lang);
const melee = { actionKey: 'attack.melee', label: 'Mêlée' };
const force = { actionKey: 'stat.force', label: 'Force' };
const luck = { formula: '1d20 + 3', label: 'Chance' };
const names = (r) => (Array.isArray(r.data) ? r.data.map((a) => a.label).join() : JSON.stringify(r.data));

// ---------- saving and reading ----------
const empty = await read(player);
check('Empty at first', empty.status === 200 && names(empty) === '', names(empty));
const saved = await save(player, [melee, force, luck]);
check('Saved in the order sent', saved.status === 200 && names(saved) === 'Mêlée,Force,Chance', names(saved));
check('Free roll: spaces taken out', saved.data[2]?.formula === '1d20+3' && saved.data[2]?.actionKey == null, JSON.stringify(saved.data[2]));
const again = await read(player);
check('Read back as saved, same ids', JSON.stringify(again.data) === JSON.stringify(saved.data), names(again));
await save(player, [luck, melee]);
check('Saving replaces the list', names(await read(player)) === 'Chance,Mêlée', names(await read(player)));
const origin = await http('GET', `/character/${hero.id}/quick-actions`, player.token);
check('Without campaignId: campaign of origin', names(origin) === 'Chance,Mêlée', names(origin));

// ---------- personal ----------
check('The GM has their own list', names(await read(gm)) === '', names(await read(gm)));
await save(gm, [force]);
check("The GM's list does not change the player's", names(await read(player)) === 'Chance,Mêlée' && names(await read(gm)) === 'Force');
for (const [name, who, at, status] of [
  ["Another player's character", other, url(), 403],
  ['Campaign without this character', player, url(elsewhere.id), 403],
  ['Signed out', null, url(), 401],
]) {
  const [r, w] = [await read(who, at), await save(who, [melee], at)];
  check(`${name}: ${status}`, r.status === status && w.status === status, `${r.status} / ${w.status}`);
}
const none = await read(player, url(camp.id, '00000000-0000-0000-0000-000000000001'));
check('Unknown character: refused', none.status === 403 || none.status === 404, String(none.status));

// ---------- refused, in both languages, list left as it was ----------
const many = (n) => Array.from({ length: n }, (_, i) => ({ actionKey: `k${i}`, label: `K${i}` }));
for (const [name, list, fr, en] of [
  ['Too many', many(13), 'Trop de raccourcis.', 'Too many shortcuts.'],
  ['Twice the same', [melee, melee], 'Ce raccourci est déjà dans la barre.', 'This shortcut is already in the bar.'],
  ['Neither action nor roll', [{ label: 'X' }], 'Raccourci invalide.', 'Invalid shortcut.'],
  ['Action and roll', [{ ...melee, formula: '1d6' }], 'Raccourci invalide.', 'Invalid shortcut.'],
  ['Empty entry', [null], 'Raccourci invalide.', 'Invalid shortcut.'],
  ['Key too long', [{ actionKey: 'k'.repeat(121), label: 'X' }], 'Raccourci invalide.', 'Invalid shortcut.'],
  ['No name', [{ formula: '1d6', label: ' ' }], 'Le nom du raccourci est obligatoire.', 'The shortcut needs a name.'],
  ['Name too long', [{ formula: '1d6', label: 'n'.repeat(61) }], 'Le nom du raccourci est trop long.', 'The name of the shortcut is too long.'],
  ['Not dice', [{ formula: 'abc', label: 'X' }], 'Formule de dés invalide.', 'Invalid dice formula.'],
  ['Too many dice', [{ formula: '101d6', label: 'X' }], 'Formule de dés invalide.', 'Invalid dice formula.'],
  ['Name inside the formula', [{ formula: '1d6[x]', label: 'X' }], 'Formule de dés invalide.', 'Invalid dice formula.'],
  ['Number too big', [{ formula: '1d6+99999999999', label: 'X' }], 'Formule de dés invalide.', 'Invalid dice formula.'],
]) {
  const [a, b] = [await save(player, list), await save(player, list, url(), 'en-US')];
  check(`${name}: refused`, a.status === 400 && a.data?.message === fr && b.data?.message === en, `${a.status} ${JSON.stringify(a.data)} ${JSON.stringify(b.data)}`);
}
check('Nothing refused was saved', names(await read(player)) === 'Chance,Mêlée');
check('Twelve are accepted', (await save(player, many(12))).status === 200);

// ---------- paused game, end of the character ----------
await must('PUT', `/campaign/${camp.id}/status`, gm.token, { status: 'Paused' });
check('Paused game: the bar can still be arranged', (await save(player, [melee])).status === 200);
const gone = await http('DELETE', `/character/${hero.id}`, gm.token);
check('A character with shortcuts can be deleted', gone.status < 300, `${gone.status} ${JSON.stringify(gone.data)}`);

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
