// Texts the server writes, in the language of whoever acts (Accept-Language): refusals of a paused
// game, dice, initiative in the chat, import warnings, password rule, names of the starting types.
// Whether every message has its English: scripts/check-translations.mjs.
//
// Same setup as access-control.mjs (throwaway database). It can run on an empty database or after
// the other suites: it bootstraps the SuperAdmin only if needed and uses its own pseudos.
//
//   node tests/integration/messages.mjs        # from the repo root
const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PWD = 'Test-Password-123!';
const run = Date.now().toString(36);
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '  — ' + detail : ''}`);
};

async function http(method, path, token, body, lang = 'fr-FR') {
  const form = body instanceof FormData;
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Accept-Language': lang, ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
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
/** The same refused call in both languages. */
async function both(name, status, fr, en, method, path, token, body) {
  for (const [lang, expected] of [['fr-FR', fr], ['en-US', en]]) {
    const r = await http(method, path, token, body, lang);
    const said = r.data?.message ?? Object.values(r.data?.errors ?? {}).flat().join(' ');
    check(`${name} (${lang.slice(0, 2)})`, r.status === status && said === expected, `${r.status} ${JSON.stringify(r.data)}`);
  }
}

// ---------- setup ----------
const boot = await http('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
if (boot.status >= 300 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status}`);
const admin = await must('POST', '/auth/login', null, { pseudo: 'admin', password: PWD });
const ROLES = { player: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }], gm: [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }] };
const account = async (key, lang) => {
  const pseudo = `ms-${key}-${run}`;
  await must('POST', '/auth/register', admin.token, { pseudo, password: PWD, email: `${pseudo}@test.local`, firstName: 'M', lastName: 'S', roles: ROLES[key] }, lang);
  return must('POST', '/auth/login', null, { pseudo, password: PWD });
};
const gm = await account('gm', 'fr-FR');
const player = await account('player', 'en-US');

// ---------- starting types ----------
const namesOf = async (who) => (await must('GET', '/characterType/mine', who.token, undefined, 'fr-FR')).map((t) => t.name).sort().join();
check('Types: French account', (await namesOf(gm)) === ['Créature', 'PNJ', 'Personnage joueur'].sort().join(), await namesOf(gm));
check('Types: English account, kept when read in French', (await namesOf(player)) === 'Creature,NPC,Player character', await namesOf(player));

// ---------- a campaign, a map, a player's character ----------
const world = await must('POST', '/world', gm.token, { name: `MsW ${run}`, description: 'd', owner: { id: gm.user.id } });
const camp = await must('POST', '/campaign', gm.token, { name: 'Ms', description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
const newMap = async (name) => {
  await must('POST', '/map', gm.token, { name, description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
  return (await must('GET', `/map/${camp.id}/all`, gm.token)).find((m) => m.name === name);
};
const [here, there] = [await newMap('MsHere'), await newMap('MsThere')];
const stageId = here.stages[0].id;
const typeId = (await must('GET', '/characterType/mine', gm.token))[0].id;
const hero = (await must('POST', '/character', gm.token, { name: 'MsHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: true }, combat: { initiativeMode: 'manual', showHpToPlayers: true } });
await must('POST', `/token/${hero.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
const token = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === hero.id);

// ---------- a player who acts at the wrong time ----------
const move = ['PUT', '/token', player.token, { ...token, positionX: 50 }];
const edit = ['PUT', `/character/${hero.id}/sheet`, player.token, { pvCurrent: 5 }];
const status = (s) => must('PUT', `/campaign/${camp.id}/status`, gm.token, { status: s });
await both('Token: game being prepared', 403, 'La partie est en préparation : action impossible.', 'The game is being prepared: you cannot do this yet.', ...move);
await status('Active');
await status('Paused');
await both('Token: game paused', 403, 'La partie est en pause : action impossible.', 'The game is paused: you cannot do this now.', ...move);
await both('Sheet: game paused', 403, 'La partie est en pause : modification impossible.', 'The game is paused: you cannot change this now.', ...edit);
await status('Active');

// ---------- dice ----------
const roll = (formula) => ['POST', '/chat', player.token, { content: `/r ${formula}`, campaignId: camp.id }];
await both('Dice: formula', 400, 'Formule invalide : abc. Format attendu : 2d6+3', 'Invalid formula: abc. Expected format: 2d6+3', ...roll('abc'));
await both('Dice: number', 400, 'Nombre de dés invalide (1-100).', 'Invalid number of dice (1-100).', ...roll('101d6'));
await both('Dice: sides', 400, 'Nombre de faces invalide (2-1000).', 'Invalid number of sides (2-1000).', ...roll('1d1'));
await both('Dice: kept', 400, 'Nombre de dés gardés invalide.', 'Invalid number of dice to keep.', ...roll('2d6kh3'));

// ---------- initiative in the chat ----------
const logs = async () => (await must('GET', `/chat/campaign/${camp.id}`, gm.token)).map((m) => m.content ?? '');
for (const [lang, line] of [['fr-FR', /^Initiative de MsHero : \d+ \(d20 : \d+\)$/], ['en-US', /^Initiative of MsHero: \d+ \(d20: \d+\)$/]]) {
  const fight = await must('POST', `/campaign/${camp.id}/combat`, gm.token, { mapStageId: stageId });
  await must('POST', `/campaign/${camp.id}/combat/${fight.id}/join`, player.token, { tokenId: token.id }, lang);
  const found = await logs();
  check(`Initiative: chat line (${lang.slice(0, 2)})`, found.some((c) => line.test(c)), JSON.stringify(found));
  await must('DELETE', `/campaign/${camp.id}/combat/${fight.id}`, gm.token);
}

// ---------- import: a portal to a map left out ----------
await must('POST', `/map/stage/${stageId}/portals`, gm.token, { sourceStageId: stageId, targetStageId: there.stages[0].id, posX: 0, posY: 0, targetX: 0, targetY: 0, label: 'Puits', icon: 'mdi-gate' });
const zip = await (await fetch(`${BASE}/campaign/${camp.id}/maps/export?mapIds=${here.id}`, { headers: { Authorization: `Bearer ${gm.token}` } })).blob();
for (const [lang, expected] of [
  ['fr-FR', "Portail 'Puits' : stage cible absent de l'export (portail cross-map ignoré)."],
  ['en-US', "Portal 'Puits': its target level is not in the export (portal to another map skipped)."],
]) {
  const form = new FormData();
  form.append('file', zip, 'maps.zip');
  const done = await must('POST', `/campaign/${camp.id}/maps/import`, gm.token, form, lang);
  check(`Import: warning (${lang.slice(0, 2)})`, done.warnings.length === 1 && done.warnings[0] === expected, JSON.stringify(done.warnings));
}

// ---------- form errors ----------
await both('Password too weak', 400, 'Le mot de passe doit contenir au moins 12 caractères, une majuscule, un chiffre et un caractère spécial.',
  'The password needs at least 12 characters, an uppercase letter, a digit and a special character.',
  'POST', '/auth/register', admin.token, { pseudo: `ms-weak-${run}`, password: 'short', email: `ms-weak-${run}@test.local`, firstName: 'M', lastName: 'S', roles: ROLES.player });

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
