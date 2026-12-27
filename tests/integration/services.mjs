// End-to-end check of the admin, auth, chat, encounter and campaign-invitation paths
// (the services whose data access moved into repositories, nov. 2026).
//
// Same backend as access-control.mjs: empty database, or right after the other suites
// (bootstraps the SuperAdmin only if needed). The reset-password check writes a token
// straight into the database: `psql` on PATH (CI) or the noctaris-test-db Docker container.
//
//   node tests/integration/services.mjs        # from the repo root
//
// Exit code 0 = all checks passed. Login is rate-limited, so the run waits ~1 min.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const BASE = process.env.NOCTARIS_API ?? 'http://localhost:5099/api';
const PG_URL = process.env.NOCTARIS_TEST_PG ?? 'postgresql://test:test@localhost:5433/noctaris_test';
const PWD = 'Test-Password-123!';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = Date.now().toString(36);

async function http(method, path, token, body) {
  for (;;) {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 429) { console.log(`  (${path} rate limited, waiting 20s)`); await sleep(20000); continue; }
    let data = null;
    try { data = await res.json(); } catch { /* empty body */ }
    return { status: res.status, data };
  }
}
async function must(method, path, token, body) {
  const r = await http(method, path, token, body);
  if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
const st = async (method, path, token, body) => (await http(method, path, token, body)).status;
const login = (pseudo, password = PWD) => must('POST', '/auth/login', null, { pseudo, password });

function sql(statement) {
  try {
    return execFileSync('psql', [PG_URL, '-tAc', statement], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return execFileSync('docker', ['exec', 'noctaris-test-db', 'psql', '-U', 'test', '-d', 'noctaris_test', '-tAc', statement],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  }
}

// ---------- setup ----------
const boot = await http('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: 'admin', password: PWD, firstName: 'A', lastName: 'A' });
if (boot.status >= 300 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status}`);
const admin = await login('admin');
const PLAYER_ROLE = [{ id: '33333333-3333-3333-3333-333333333333', name: 'Player' }];
const ADMIN_ROLE = [{ id: '22222222-2222-2222-2222-222222222222', name: 'Admin' }];
const P = (name) => `sv-${name}-${run}`;
for (const [p, roles] of [[P('gm'), ADMIN_ROLE], [P('player'), PLAYER_ROLE], [P('outsider'), PLAYER_ROLE], [P('joiner'), PLAYER_ROLE], [P('player2'), PLAYER_ROLE]]) {
  await must('POST', '/auth/register', admin.token, { pseudo: p, password: PWD, email: `${p}@test.local`, firstName: p, lastName: p, roles });
}
const gm = await login(P('gm'));
const player = await login(P('player'));
const outsider = await login(P('outsider'));
const joiner = await login(P('joiner'));
const player2 = await login(P('player2'));

const world = await must('POST', '/world', gm.token, { name: 'SVW', description: 'd', owner: { id: gm.user.id } });
const camp = await must('POST', '/campaign', gm.token, { name: 'SVC', description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player.user.id, role: 'Player' });
await must('POST', '/campaign/player', gm.token, { idCampaign: camp.id, idPlayer: player2.user.id, role: 'Player' });
await must('POST', '/map', gm.token, { name: 'SVM', description: 'd', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
const stageId = (await must('GET', `/map/${camp.id}/all`, gm.token))[0].stages[0].id;
await must('PUT', `/campaign/${camp.id}/status`, gm.token, { status: 'Active' });
// Character types belong to an account: the GM's for their campaign, the admin's for the foreign one.
const typeId = (await must('POST', '/characterType', gm.token, { name: `SvType-${run}` })).id;
const fTypeId = (await must('POST', '/characterType', admin.token, { name: `SvType-${run}` })).id;
const goblin = (await must('POST', '/character', gm.token, { name: 'SvGob', type: { id: typeId }, campaign: { id: camp.id } })).dto;
const missingId = randomUUID();
// A campaign the GM is not part of: for the cross-campaign checks.
const fWorld = await must('POST', '/world', admin.token, { name: 'SVFW', description: 'd', owner: { id: admin.user.id } });
const fCamp = await must('POST', '/campaign', admin.token, { name: 'SVFC', description: 'd', world: { id: fWorld.id }, worldId: fWorld.id, tags: '', gameSystemKey: 'simple-jdr' });
await must('POST', '/map', admin.token, { name: 'SVFM', description: 'd', gridSize: 50, showGrid: true, campaign: { id: fCamp.id } });
const fStageId = (await must('GET', `/map/${fCamp.id}/all`, admin.token))[0].stages[0].id;
const fChar = (await must('POST', '/character', admin.token, { name: 'SvForeign', type: { id: fTypeId }, campaign: { id: fCamp.id } })).dto;
console.log('setup ok', { campaign: camp.id, stage: stageId });

// ---------- admin: users ----------
const users = await http('GET', '/admin/users', admin.token);
check('Admin: SuperAdmin lists users', users.status === 200 && users.data.some((u) => u.pseudo === P('gm')));
check('Admin: non-SuperAdmin refused (403)', (await st('GET', '/admin/users', gm.token)) === 403);
const upd = await http('PUT', `/admin/users/${outsider.user.id}`, admin.token,
  { pseudo: P('outsider'), firstName: 'Renamed', lastName: 'L', email: `${P('outsider')}@test.local`, roleIds: [PLAYER_ROLE[0].id], isEnabled: true });
check('Admin: update user', upd.status === 200 && upd.data.firstName === 'Renamed' && upd.data.roles.some((r) => r.name === 'Player'));
check('Admin: update user with taken pseudo (409)',
  (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, { pseudo: P('gm'), roleIds: [PLAYER_ROLE[0].id], isEnabled: true })) === 409);
check('Admin: update unknown user (404)',
  (await st('PUT', `/admin/users/${missingId}`, admin.token, { roleIds: [PLAYER_ROLE[0].id], isEnabled: true })) === 404);

// Account management rules (audit page 10).
const SUPER_ROLE_ID = '11111111-1111-1111-1111-111111111111';
const selfBody = { pseudo: 'admin', firstName: 'A', lastName: 'A', email: '', roleIds: [SUPER_ROLE_ID], isEnabled: true };
const outsiderBody = { pseudo: P('outsider'), firstName: 'Renamed', lastName: 'L', email: `${P('outsider')}@test.local`, roleIds: [PLAYER_ROLE[0].id], isEnabled: true };
check('Admin: two roles refused (400)',
  (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, { ...outsiderBody, roleIds: [PLAYER_ROLE[0].id, ADMIN_ROLE[0].id] })) === 400);
check('Admin: email taken in another case refused (409)',
  (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, { ...outsiderBody, email: `${P('gm')}@TEST.local`.toUpperCase() })) === 409);
check('Admin: blank pseudo refused (400)',
  (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, { ...outsiderBody, pseudo: '  ' })) === 400);
check('Admin: cannot disable own account (400)',
  (await st('PUT', `/admin/users/${admin.user.id}`, admin.token, { ...selfBody, isEnabled: false })) === 400);
check('Admin: cannot drop own SuperAdmin role (400)',
  (await st('PUT', `/admin/users/${admin.user.id}`, admin.token, { ...selfBody, roleIds: [PLAYER_ROLE[0].id] })) === 400);
const cleared = await http('PUT', `/admin/users/${outsider.user.id}`, admin.token, { ...outsiderBody, firstName: '' });
check('Admin: first name can be cleared', cleared.status === 200 && cleared.data.firstName === '');
check('Admin: reset link for an account without email (400)',
  (await st('POST', `/admin/users/${admin.user.id}/send-reset`, admin.token)) === 400);
check('Forgot password: blank email refused (400)', (await st('POST', '/auth/forgot-password', null, { email: '' })) === 400);
const adminList = (await must('GET', '/admin/users', admin.token));
const adminRow = adminList.find((u) => u.id === admin.user.id);
const gmRow = adminList.find((u) => u.id === gm.user.id);
check('Admin: last login recorded', !!adminRow?.lastLogin && Date.now() - new Date(adminRow.lastLogin) < 3600e3, adminRow?.lastLogin);
check('Admin: never-signed-in shows null', adminList.every((u) => u.lastLogin === null || !u.lastLogin.startsWith('0001')));
check('Admin: ownership counts', gmRow?.ownedWorlds >= 1 && gmRow?.ownedCampaigns >= 1, JSON.stringify(gmRow && [gmRow.ownedWorlds, gmRow.ownedCampaigns, gmRow.otherPlayersCharacters]));
check('Admin: disable user', (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, { ...outsiderBody, isEnabled: false })) === 200);
check('Disabled: login refused (403)', (await st('POST', '/auth/login', null, { pseudo: P('outsider'), password: PWD })) === 403);
check('Disabled: existing token refused (401)', (await st('GET', '/user/profile', outsider.token)) === 401);
check('Admin: re-enable user', (await st('PUT', `/admin/users/${outsider.user.id}`, admin.token, outsiderBody)) === 200);
check('Re-enabled: token works again', (await st('GET', '/user/profile', outsider.token)) === 200);

// ---------- admin + auth: invitations ----------
// FrontendUrl may use the hash router (/#/register?token=...): read the query by hand.
const tokenOf = (link) => decodeURIComponent(link.split('token=')[1]);
check('Invitation: non-SuperAdmin cannot create (403)', (await st('POST', '/auth/invitation', gm.token, { assignedRole: 'Player', expiresInHours: 1 })) === 403);
const inv1 = tokenOf((await must('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 1 })).link);
let invList = await must('GET', '/admin/invitations', admin.token);
const inv1Row = invList.find((i) => !i.used && i.createdByPseudo === 'admin' && Math.abs(new Date(i.expiresAt) - Date.now() - 3600e3) < 120e3);
check('Invitation: listed, unused, expires in ~1h', !!inv1Row);
const ext = await http('PUT', `/admin/invitations/${inv1Row?.id}/extend`, admin.token);
check('Invitation: extend adds 7 days to the expiry (1 h left -> ~7 d 1 h)', ext.status === 200 && Math.abs(new Date(ext.data.expiresAt) - Date.now() - 7 * 864e5 - 3600e3) < 120e3 && ext.data.createdByPseudo === 'admin');
check('Invitation: extend unknown (404)', (await st('PUT', `/admin/invitations/${missingId}/extend`, admin.token)) === 404);
const ext2 = await http('PUT', `/admin/invitations/${inv1Row?.id}/extend`, admin.token);
check('Invitation: extending an active one adds 7 days to its expiry', ext2.status === 200
  && Math.abs(new Date(ext2.data.expiresAt) - new Date(ext.data.expiresAt) - 7 * 864e5) < 5e3);
check('Invitation: list gives the token of an unused one', invList.find((i) => i.id === inv1Row?.id)?.token === inv1);
check('Invitation: unknown role refused (400)', (await st('POST', '/auth/invitation', admin.token, { assignedRole: 'Foo', expiresInHours: 1 })) === 400);
check('Invitation: duration out of range refused (400)',
  (await st('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 0 })) === 400
  && (await st('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 24 * 31 })) === 400);
check('Invitation: invalid email refused (400)', (await st('POST', '/auth/invitation', admin.token, { email: 'not-an-email', assignedRole: 'Player', expiresInHours: 1 })) === 400);
check('Invitation: email of an existing account refused (409)',
  (await st('POST', '/auth/invitation', admin.token, { email: `${P('gm')}@test.local`, assignedRole: 'Player', expiresInHours: 1 })) === 409);
// SMTP is absent in tests: the invitation is kept and the response says the mail did not leave.
const mailed = await http('POST', '/auth/invitation', admin.token, { email: `mailfail-${run}@test.local`, assignedRole: 'Player', expiresInHours: 1 });
check('Invitation: mail failure keeps the invitation (200, emailSent false)',
  mailed.status === 200 && mailed.data.emailSent === false && !!mailed.data.token && mailed.data.link.includes('/#/register?token='), JSON.stringify(mailed.data));

const invited = P('invited');
const reg = { token: inv1, pseudo: invited, password: PWD, firstName: 'I', lastName: 'I' };
const chk = (token) => must('GET', `/auth/invitation/check?token=${encodeURIComponent(token)}`, null);
const c1 = await chk(inv1);
check('Invitation check: valid link without email', c1.valid === true && c1.hasEmail === false, JSON.stringify(c1));
check('Invitation check: unknown link', (await chk('nope-' + run)).valid === false);
check('Invitation: email required when the invitation has none (400)', (await st('POST', '/auth/register/invitation', null, reg)) === 400);
const weak = await http('POST', '/auth/register/invitation', null, { ...reg, email: `${invited}@test.local`, password: 'abcdef' });
check('Invitation: weak password refused with the rule (400)', weak.status === 400 && JSON.stringify(weak.data?.errors ?? {}).includes('12'), JSON.stringify(weak.data).slice(0, 160));
// An invitation that carries an email (set in base: creating one through the API would send a mail).
const inv1e = tokenOf((await must('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 1 })).link);
sql(`UPDATE "Invitations" SET "Email" = '${invited}-mail@test.local' WHERE "Token" = '${inv1e}'`);
const c1e = await chk(inv1e);
check('Invitation check: link with email', c1e.valid === true && c1e.hasEmail === true, JSON.stringify(c1e));
reg.email = `${invited}@test.local`;
check('Invitation: register', (await st('POST', '/auth/register/invitation', null, reg)) === 200);
// An invitation whose email got taken by an account in the meantime must not create a second one.
const invTaken = tokenOf((await must('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 1 })).link);
sql(`UPDATE "Invitations" SET "Email" = '${P('gm')}@test.local' WHERE "Token" = '${invTaken}'`);
check('Invitation: email taken since then (400)',
  (await st('POST', '/auth/register/invitation', null, { ...reg, token: invTaken, pseudo: invited + 't', email: undefined })) === 400);
check('Invitation check: used link is invalid', (await chk(inv1)).valid === false);
check('Invitation: email already used (400)', (await st('POST', '/auth/register/invitation', null, { ...reg, token: inv1e, pseudo: invited + 'e', email: undefined })) === 200
  && (await st('POST', '/auth/register/invitation', null, { ...reg, token: tokenOf((await must('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 1 })).link), pseudo: invited + 'f' })) === 400);
check('Invitation: token single use (400)', (await st('POST', '/auth/register/invitation', null, { ...reg, pseudo: invited + 'b' })) === 400);
const invitedUser = await login(invited);
check('Invitation: invited user has the assigned role', invitedUser.user.roles?.some?.((r) => r.name === 'Player') ?? true);
invList = await must('GET', '/admin/invitations', admin.token);
check('Invitation: now marked used', invList.find((i) => i.id === inv1Row?.id)?.used === true);
check('Invitation: used one cannot be revoked (400)', (await st('DELETE', `/admin/invitations/${inv1Row?.id}`, admin.token)) === 400);
check('Invitation: used one cannot be extended (400)', (await st('PUT', `/admin/invitations/${inv1Row?.id}/extend`, admin.token)) === 400);

const inv2 = tokenOf((await must('POST', '/auth/invitation', admin.token, { assignedRole: 'Player', expiresInHours: 2 })).link);
const inv2Row = (await must('GET', '/admin/invitations', admin.token)).find((i) => !i.used && Math.abs(new Date(i.expiresAt) - Date.now() - 7200e3) < 120e3);
check('Invitation: revoke unused (204)', (await st('DELETE', `/admin/invitations/${inv2Row?.id}`, admin.token)) === 204);
check('Invitation: revoked token refused (400)', (await st('POST', '/auth/register/invitation', null, { ...reg, token: inv2, pseudo: invited + 'c' })) === 400);
check('Invitation: revoke unknown (404)', (await st('DELETE', `/admin/invitations/${missingId}`, admin.token)) === 404);

check('Admin: cannot delete own account (400)', (await st('DELETE', `/admin/users/${admin.user.id}`, admin.token)) === 400);
check('Admin: delete user (204)', (await st('DELETE', `/admin/users/${invitedUser.user.id}`, admin.token)) === 204
  && !(await must('GET', '/admin/users', admin.token)).some((u) => u.id === invitedUser.user.id));
check('Admin: delete unknown user (404)', (await st('DELETE', `/admin/users/${missingId}`, admin.token)) === 404);

// ---------- lore: a player's article about their own character ----------
{
  const own = (await must('POST', '/character', gm.token, { name: 'SvLoreHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
  const art = await http('POST', `/world/${world.id}/lore`, player.token, { title: 'Mon passé', content: '<p>x</p>', isPublic: false, tags: [], order: 0, characterId: own.id });
  check('Lore: a player can keep a private draft about their character', art.status === 200 && art.data?.dto?.isPublic === false
    && art.data?.dto?.authorId === player.user.id && art.data?.dto?.canEdit === true, JSON.stringify(art.data).slice(0, 200));
  const mine = await must('GET', `/world/${world.id}/lore/character/${own.id}`, player.token);
  check('Lore: the author sees their draft', mine.some((a) => a.title === 'Mon passé'));
  check('Lore: the world owner sees the player draft',
    (await must('GET', `/world/${world.id}/lore/character/${own.id}`, gm.token)).some((a) => a.title === 'Mon passé'));
  const gmPub = (await must('POST', `/world/${world.id}/lore`, gm.token, { title: 'Version du MJ', content: '', isPublic: true, tags: [], order: 0, characterId: own.id })).dto;
  const seenPub = (await must('GET', `/world/${world.id}/lore/character/${own.id}`, player.token)).find((a) => a.id === gmPub.id);
  check('Lore: the player reads the GM article but may not edit it', seenPub?.canEdit === false
    && (await st('PUT', `/world/${world.id}/lore/${gmPub.id}`, player.token, { ...gmPub, title: 'Pirate' })) === 403
    && (await st('DELETE', `/world/${world.id}/lore/${gmPub.id}`, player.token)) === 403);
  const gmPriv = await http('POST', `/world/${world.id}/lore`, gm.token, { title: 'Secret du MJ', content: '', isPublic: false, tags: [], order: 0, characterId: own.id });
  check('Lore: the GM can still write a private one, hidden from the player', gmPriv.data?.dto?.isPublic === false
    && !(await must('GET', `/world/${world.id}/lore/character/${own.id}`, player.token)).some((a) => a.title === 'Secret du MJ'));
}

// ---------- worlds: members list ----------
check('World members: a player of the world can read them', (await st('GET', `/world/players/${world.id}`, player.token)) === 200);
{
  const members = await must('GET', `/world/players/${world.id}`, player.token);
  check('World members: identity only, no e-mail or account roles',
    members.length > 0 && members.every((m) => m.pseudo && !('email' in m) && !('roles' in m)));
}
check('World members: an outsider cannot (403)', (await st('GET', `/world/players/${world.id}`, outsider.token)) === 403);

// ---------- worlds: delete refusals ----------
check('World delete: not the owner (403)', (await st('DELETE', `/world/${world.id}`, player.token)) === 403);
check('World delete: unknown world (404)', (await st('DELETE', `/world/${missingId}`, gm.token)) === 404);

// ---------- profile ----------
{
  const me = await login(P('outsider'));
  const prof = (extra) => http('PUT', '/user/profile', me.token, { pseudo: P('outsider'), firstName: 'O', lastName: 'O', ...extra });
  check('Profile: email updated', (await prof({ email: `out-${run}@test.local` })).status === 200
    && (await must('GET', '/user/profile', me.token)).email === `out-${run}@test.local`);
  check('Profile: invalid email (400)', (await prof({ email: 'pas-un-email' })).status === 400);
  check('Profile: email of another account (400)', (await prof({ email: `${invited}-mail@test.local` })).status === 400);
  check('Profile: no email field keeps it', (await prof({})).status === 200
    && (await must('GET', '/user/profile', me.token)).email === `out-${run}@test.local`);
  const weakPwd = await http('PUT', '/user/password', me.token, { currentPassword: PWD, newPassword: 'abcdef' });
  check('Profile: weak new password refused with the rule (400)', weakPwd.status === 400 && JSON.stringify(weakPwd.data).includes('12'));
}

// ---------- auth: password reset, bootstrap ----------
check('Bootstrap: refused once users exist (403)',
  (await st('POST', '/auth/bootstrap', null, { token: 'bootstrap', pseudo: P('boot'), password: PWD, firstName: 'B', lastName: 'B' })) === 403);
check('Forgot password: unknown email still 200', (await st('POST', '/auth/forgot-password', null, { email: `nobody-${run}@test.local` })) === 200);
check('Reset password: unknown token (400)', (await st('POST', '/auth/reset-password', null, { token: 'nope-' + run, newPassword: PWD + 'x' })) === 400);
const resetToken = 'reset-' + run;
const expiredToken = 'expired-' + run;
sql(`INSERT INTO "PasswordResetTokens" ("Id","UserId","Token","ExpiresAt","Used","CreatedAt") VALUES
  ('${randomUUID()}','${outsider.user.id}','${resetToken}',now() + interval '1 hour',false,now()),
  ('${randomUUID()}','${outsider.user.id}','${expiredToken}',now() - interval '1 minute',false,now())`);
const NEW_PWD = PWD + 'new';
const rchk = async (token) => (await must('GET', `/auth/reset-password/check?token=${encodeURIComponent(token)}`, null)).valid;
check('Reset check: valid / expired / unknown', (await rchk(resetToken)) === true && (await rchk(expiredToken)) === false && (await rchk('nope-' + run)) === false);
check('Reset password: expired token (400)', (await st('POST', '/auth/reset-password', null, { token: expiredToken, newPassword: NEW_PWD })) === 400);
check('Reset password: valid token', (await st('POST', '/auth/reset-password', null, { token: resetToken, newPassword: NEW_PWD })) === 200);
check('Reset check: used token is invalid', (await rchk(resetToken)) === false);
check('Reset password: token single use (400)', (await st('POST', '/auth/reset-password', null, { token: resetToken, newPassword: PWD })) === 400);
check('Reset password: new password works', (await http('POST', '/auth/login', null, { pseudo: P('outsider'), password: NEW_PWD })).status === 200);

// ---------- chat ----------
const say = (token, content, extra = {}) => http('POST', '/chat', token, { content, campaignId: camp.id, ...extra });
const msgs = async (token) => (await must('GET', `/chat/campaign/${camp.id}`, token));
const text = await say(gm.token, 'hello ' + run);
check('Chat: GM text message', text.status === 200 && text.data.dto.messageType === 0 && text.data.dto.content === 'hello ' + run);
check('Chat: empty message refused (400)', (await say(gm.token, '   ')).status === 400);
const roll = await say(player.token, '/r 1d20 [Force]');
check('Chat: player dice roll', roll.status === 200 && roll.data.dto.messageType === 1 && roll.data.dto.diceTotal >= 1 && roll.data.dto.diceTotal <= 20 && roll.data.dto.diceLabel === 'Force');
// Advantage / Disadvantage (5E): 2 d20, keep the highest / lowest, the bonus added once.
const adv = await say(player.token, '/r 2d20kh1+3 [Force · Avantage]');
const advDice = JSON.parse(adv.data?.dto?.diceDetails ?? '[]');
check('Chat: 2d20kh1 keeps the highest d20', adv.status === 200 && advDice.length === 2 && adv.data.dto.diceTotal === Math.max(...advDice) + 3
  && adv.data.dto.diceFormula === '2d20kh1+3', JSON.stringify(adv.data?.dto && { f: adv.data.dto.diceFormula, d: advDice, t: adv.data.dto.diceTotal }));
const dis = await say(player.token, '/r 2d20KL1');
const disDice = JSON.parse(dis.data?.dto?.diceDetails ?? '[]');
check('Chat: 2d20kl1 keeps the lowest d20', dis.status === 200 && dis.data.dto.diceTotal === Math.min(...disDice));
check('Chat: keeping more dice than rolled refused (400)', (await say(player.token, '/r 2d20kh3')).status === 400);
const secret = await say(player.token, '/sr 1d6');
check('Chat: player secret roll', secret.status === 200 && secret.data.dto.messageType === 2);
check('Chat: secret roll result seen by the GM', (await msgs(gm.token)).some((m) => m.id === secret.data.dto.id && m.diceTotal >= 1));
check('Chat: secret roll result hidden from other players', !(await msgs(player2.token)).some((m) => m.id === secret.data.dto.id));
check('Chat: secret roll visible to its author', (await msgs(player.token)).some((m) => m.id === secret.data.dto.id));
check('Chat: secret roll notice kept for other players, no result in it',
  (await msgs(player2.token)).some((m) => m.messageType === 3 && m.diceFormula === '1d6' && m.diceTotal == null && m.diceDetails == null));
check('Chat: no notice for the author nor the GM (they see the result)',
  !(await msgs(player.token)).some((m) => m.messageType === 3) && !(await msgs(gm.token)).some((m) => m.messageType === 3));
check('Chat: secret roll without formula (400)', (await say(player.token, '/sr')).status === 400);
{
  const labelled = await say(player.token, '/sr 1d20 [Discretion]');
  check('Chat: secret roll keeps its label', labelled.status === 200 && labelled.data.dto.diceLabel === 'Discretion');
  const notice = (await msgs(player2.token)).filter((m) => m.messageType === 3 && m.senderUserId === player.user.id).pop();
  check('Chat: secret roll notice without the label', !!notice && !notice.diceLabel);
}

const settings = (canRoll) => ({ permissions: { playersCanMoveTokens: true, playersCanRollDice: canRoll, playersCanEditCharacters: false }, combat: {}, gameplay: {} });
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, settings(false));
check('Chat: player roll refused when disabled (403)', (await say(player.token, '/r 1d20')).status === 403);
check('Chat: player secret roll refused when disabled (403)', (await say(player.token, '/sr 1d20')).status === 403);
check('Chat: player text still allowed when dice disabled', (await say(player.token, 'just text')).status === 200);
check('Chat: GM roll allowed when disabled', (await say(gm.token, '/r 1d20')).status === 200);
await must('PUT', `/campaign/${camp.id}/settings`, gm.token, settings(true));

// access: members only, whispers only reach sender and recipient
check('Chat: non-member cannot read (403)', (await st('GET', `/chat/campaign/${camp.id}`, outsider.token)) === 403);
check('Chat: non-member cannot post (403)', (await say(outsider.token, 'intrusion')).status === 403);
check('Chat: whisper to a non-member refused (400)', (await say(player.token, 'psst', { targetUserId: outsider.user.id })).status === 400);
check('Chat: author character of another campaign refused (400)', (await say(gm.token, 'as foreign', { authorId: fChar.id })).status === 400);
check('Chat: author character of this campaign accepted', (await say(gm.token, 'as goblin', { authorId: goblin.id })).status === 200);
{
  // Speaking as a character: the GM as anyone, a player only as one of their own.
  const mine = (await must('POST', '/character', gm.token, { name: 'SvChatHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
  check('Chat: player speaks as their own character', (await say(player.token, 'as me', { authorId: mine.id })).status === 200);
  check('Chat: player cannot speak as an NPC (403)', (await say(player.token, 'as goblin', { authorId: goblin.id })).status === 403);
  check("Chat: player cannot speak as another player's character (403)", (await say(player2.token, 'as hero', { authorId: mine.id })).status === 403);
  check('Chat: GM speaks as a player character', (await say(gm.token, 'gm as hero', { authorId: mine.id })).status === 200);
}
const WHISPER = 'WHISPER-' + run;
const whisper = await say(player.token, WHISPER, { targetUserId: gm.user.id });
check('Chat: whisper to the GM', whisper.status === 200 && whisper.data.dto.targetUserId === gm.user.id);
check('Chat: whisper visible to sender and recipient',
  (await msgs(player.token)).some((m) => m.id === whisper.data.dto.id) && (await msgs(gm.token)).some((m) => m.id === whisper.data.dto.id));
check('Chat: whisper hidden from other members', !JSON.stringify(await msgs(player2.token)).includes(WHISPER));
const p2p = await say(player.token, WHISPER + '-p2p', { targetUserId: player2.user.id });
check('Chat: player-to-player whisper hidden from the GM', p2p.status === 200 && !JSON.stringify(await msgs(gm.token)).includes(WHISPER + '-p2p'));

check('Chat: player cannot delete (403)', (await st('DELETE', `/chat/${text.data.dto.id}`, player.token)) === 403);
check('Chat: GM deletes', (await st('DELETE', `/chat/${text.data.dto.id}`, gm.token)) === 200
  && !(await msgs(gm.token)).some((m) => m.id === text.data.dto.id));
check('Chat: delete unknown (404)', (await st('DELETE', `/chat/${missingId}`, gm.token)) === 404);

// ---------- encounter templates ----------
const ENC = `/campaign/${camp.id}/encounter-templates`;
const tplBody = (name, count) => ({ name, entries: [{ characterId: goblin.id, offsetX: 0, offsetY: 0, count }] });
const created = await http('POST', ENC, gm.token, tplBody('Embuscade', 2));
check('Encounter: GM creates template (201)', created.status === 201 && created.data.name === 'Embuscade' && created.data.entries.length === 1 && created.data.entries[0].count === 2);
const tplId = created.data?.id;
check('Encounter: unknown campaign refused (403, existence not revealed)', (await st('GET', `/campaign/${missingId}/encounter-templates`, gm.token)) === 403);
check('Encounter: player cannot list (403)', (await st('GET', ENC, player.token)) === 403);
check('Encounter: player cannot create (403)', (await st('POST', ENC, player.token, tplBody('x', 1))) === 403);
check('Encounter: player cannot update (403)', (await st('PUT', `${ENC}/${tplId}`, player.token, tplBody('x', 1))) === 403);
check('Encounter: player cannot delete (403)', (await st('DELETE', `${ENC}/${tplId}`, player.token)) === 403);
const updated = await http('PUT', `${ENC}/${tplId}`, gm.token, tplBody('Embuscade 2', 3));
check('Encounter: GM updates (entries replaced)', updated.status === 200 && updated.data.name === 'Embuscade 2' && updated.data.entries.length === 1 && updated.data.entries[0].count === 3);
check('Encounter: update unknown (404)', (await st('PUT', `${ENC}/${missingId}`, gm.token, tplBody('x', 1))) === 404);
const listed = await must('GET', ENC, gm.token);
check('Encounter: GM lists it', listed.some((t) => t.id === tplId && t.entries[0].count === 3));
const spawned = await http('POST', `${ENC}/${tplId}/spawn`, gm.token, { stageId, originX: 100, originY: 100 });
check('Encounter: spawn creates count tokens', spawned.status === 200 && spawned.data.length === 3);

// Layout chosen by the server: whole cells (grid 50), compact block, no overlap, inside the level.
const cellSet = (list) => list.map((t) => `${t.positionX},${t.positionY}`).sort().join(' ');
const onGrid = (list) => list.every((t) => t.positionX % 50 === 0 && t.positionY % 50 === 0);
const noOverlap = (list) => new Set(list.map((t) => `${t.positionX},${t.positionY}`)).size === list.length;
const extraTokens = [];
const spawnAt = async (id, x, y) => {
  const r = await http('POST', `${ENC}/${id}/spawn`, gm.token, { stageId, originX: x, originY: y });
  if (Array.isArray(r.data)) extraTokens.push(...r.data);
  return r.data ?? [];
};
check('Encounter: 3 tokens in a 2 x 2 block from the clicked cell', cellSet(spawned.data ?? []) === '100,100 100,150 150,100');
const offGrid = await spawnAt(tplId, 612, 437);
check('Encounter: point off the grid snapped to its cell', cellSet(offGrid) === '600,400 600,450 650,400');
const atEdge = await spawnAt(tplId, 1490, 990);
check('Encounter: block kept inside the level (30 x 20 cells)', cellSet(atEdge) === '1400,900 1400,950 1450,900');
const negative = await spawnAt(tplId, -500, -500);
check('Encounter: no token before the first cell', cellSet(negative) === '0,0 0,50 50,0');
const big = await http('POST', ENC, gm.token, tplBody('Horde', 20));
check('Encounter: 20 tokens per entry accepted', big.status === 201 && big.data.entries[0].count === 20);
const horde = await spawnAt(big.data?.id, 612, 437);
const hx = horde.map((t) => t.positionX), hy = horde.map((t) => t.positionY);
check('Encounter: 20 tokens on whole cells, none stacked', horde.length === 20 && onGrid(horde) && noOverlap(horde));
check('Encounter: 20 tokens in a 5 x 4 block around the clicked cell',
  Math.min(...hx) === 500 && Math.max(...hx) === 700 && Math.min(...hy) === 350 && Math.max(...hy) === 500);
for (const tk of extraTokens) await st('DELETE', `/token/${tk.id}`, gm.token);
await st('DELETE', `${ENC}/${big.data?.id}`, gm.token);
check('Encounter: 0 token refused (400)', (await st('POST', ENC, gm.token, tplBody('x', 0))) === 400);
check('Encounter: 21 tokens refused (400)', (await st('POST', ENC, gm.token, tplBody('x', 21))) === 400);
check('Encounter: 21 tokens refused on update (400)', (await st('PUT', `${ENC}/${tplId}`, gm.token, tplBody('x', 21))) === 400);
check('Encounter: empty name refused (400)', (await st('POST', ENC, gm.token, tplBody('   ', 1))) === 400);
const countEn = await fetch(BASE + ENC, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' }, body: JSON.stringify(tplBody('x', 0)) });
check('Encounter: count message translated', countEn.status === 400 && (await countEn.json()).message === 'The number of tokens per character must be between 1 and 20.');
check('Encounter: refused saves leave the template unchanged', (await must('GET', ENC, gm.token)).find((t) => t.id === tplId)?.entries[0].count === 3);
check('Encounter: spawn on another campaign’s stage refused (400)',
  (await st('POST', `${ENC}/${tplId}/spawn`, gm.token, { stageId: fStageId, originX: 0, originY: 0 })) === 400
  && !(await must('GET', `/token/all/stage/${fStageId}`, admin.token)).length);
const foreignEntry = { name: 'x', entries: [{ characterId: fChar.id, offsetX: 0, offsetY: 0, count: 1 }] };
check('Encounter: create with another campaign’s character refused (400)', (await st('POST', ENC, gm.token, foreignEntry)) === 400);
check('Encounter: update with another campaign’s character refused (400)', (await st('PUT', `${ENC}/${tplId}`, gm.token, foreignEntry)) === 400);
const fENC = `/campaign/${fCamp.id}/encounter-templates`;
check('Encounter: template reached through another campaign route (404)',
  (await st('PUT', `${fENC}/${tplId}`, admin.token, tplBody('x', 1))) === 404
  && (await st('POST', `${fENC}/${tplId}/spawn`, admin.token, { stageId: fStageId, originX: 0, originY: 0 })) === 404
  && (await st('DELETE', `${fENC}/${tplId}`, admin.token)) === 404);
check('Encounter: GM deletes (204)', (await st('DELETE', `${ENC}/${tplId}`, gm.token)) === 204 && !(await must('GET', ENC, gm.token)).some((t) => t.id === tplId));
check('Encounter: delete unknown (404)', (await st('DELETE', `${ENC}/${tplId}`, gm.token)) === 404);

// ---------- character DTO wire format (vision mode, light visibility range) ----------
{
  const body = { ...goblin, type: { id: typeId }, visionMode: 'darkvision', lightEnabled: true, lightVisibilityRange: 4 };
  delete body.VisionMode;
  await must('PUT', '/character', gm.token, body);
  const ch = await must('GET', `/character/${goblin.id}`, gm.token);
  const c = ch.dto ?? ch;
  check('Character DTO: visionMode sent in camelCase', c.visionMode === 'darkvision' && !('VisionMode' in c), JSON.stringify({ visionMode: c.visionMode, VisionMode: c.VisionMode }));
  const tok = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === goblin.id);
  check('Token DTO: character carries visionMode and lightVisibilityRange',
    tok?.character?.visionMode === 'darkvision' && tok?.character?.lightVisibilityRange === 4,
    JSON.stringify({ visionMode: tok?.character?.visionMode, lightVisibilityRange: tok?.character?.lightVisibilityRange }));
  check('Character light: animation speed / strength default to normal (0.5)', c.lightAnimationSpeed === 0.5 && c.lightAnimationIntensity === 0.5, JSON.stringify([c.lightAnimationSpeed, c.lightAnimationIntensity]));
  await must('PUT', '/character', gm.token, { ...body, lightAnimation: 'ghost', lightAnimationSpeed: 0.8, lightAnimationIntensity: 3 });
  const tok2 = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === goblin.id);
  check('Character light: speed saved, strength clamped, carried by the token', tok2?.character?.lightAnimation === 'ghost'
    && Math.abs(tok2.character.lightAnimationSpeed - 0.8) < 1e-6 && tok2.character.lightAnimationIntensity === 1,
    JSON.stringify([tok2?.character?.lightAnimation, tok2?.character?.lightAnimationSpeed, tok2?.character?.lightAnimationIntensity]));
}

// ---------- placed lights: animation speed / strength ----------
{
  const L = `/map/stage/${stageId}/lights`;
  const base = { mapStageId: stageId, positionX: 10, positionY: 10, colorHex: '#ffaa00', rangeMeters: 5, attenuationMeters: 0, intensity: 1, isActive: true };
  const plain = await must('POST', L, gm.token, { ...base, animation: 'torch' });
  check('Light: speed / strength default to normal (0.5)', plain.animationSpeed === 0.5 && plain.animationIntensity === 0.5, JSON.stringify([plain.animationSpeed, plain.animationIntensity]));
  const waves = await must('POST', L, gm.token, { ...base, animation: 'waves', animationSpeed: -1, animationIntensity: 0.25 });
  check('Light: new animation kept, speed clamped to 0 (paused)', waves.animation === 'waves' && waves.animationSpeed === 0 && waves.animationIntensity === 0.25);
  await must('PUT', `${L}/${waves.id}`, gm.token, { ...waves, animation: 'chroma', animationSpeed: 0.9 });
  const after = (await must('GET', L, gm.token)).find((l) => l.id === waves.id);
  check('Light: update saves animation and speed', after?.animation === 'chroma' && Math.abs(after.animationSpeed - 0.9) < 1e-6, JSON.stringify(after));

  // Batch: animations of many lights of a map in one request (lights placed before animations existed)
  const mapId = (await must('GET', `/map/${camp.id}/all`, gm.token)).find((m) => m.stages.some((s) => s.id === stageId)).id;
  const fMapId = (await must('GET', `/map/${fCamp.id}/all`, admin.token))[0].id;
  const fLight = await must('POST', `/map/stage/${fStageId}/lights`, admin.token, { ...base, mapStageId: fStageId, animation: 'none' });
  const B = `/map/${mapId}/lights/animations`;
  const item = (l, animation = 'torch') => ({ lightId: l.id, animation, animationSpeed: 0.6, animationIntensity: 1.5 });
  check('Light batch: player refused (403)', (await st('PUT', B, player.token, { items: [item(plain)] })) === 403);
  check('Light batch: unknown animation refused (400)', (await st('PUT', B, gm.token, { items: [item(plain, 'disco')] })) === 400);
  check('Light batch: empty list refused (400)', (await st('PUT', B, gm.token, { items: [] })) === 400);
  check('Light batch: light of another map refused (404)', (await st('PUT', B, gm.token, { items: [item(plain), item(fLight)] })) === 404);
  check('Light batch: GM of another campaign refused on this map (403)', (await st('PUT', `/map/${fMapId}/lights/animations`, gm.token, { items: [item(fLight)] })) === 403);
  check('Light batch: refused batch changes nothing', (await must('GET', L, gm.token)).find((l) => l.id === plain.id)?.animationSpeed === 0.5);
  const done = await must('PUT', B, gm.token, { items: [item(plain, 'fire'), item(waves, 'ghost')] });
  const now = await must('GET', L, gm.token);
  const p2 = now.find((l) => l.id === plain.id); const w2 = now.find((l) => l.id === waves.id);
  check('Light batch: animations saved, speed kept, strength clamped, colour untouched',
    done.length === 2 && p2?.animation === 'fire' && w2?.animation === 'ghost'
    && Math.abs(p2.animationSpeed - 0.6) < 1e-6 && p2.animationIntensity === 1 && p2.colorHex === '#ffaa00',
    JSON.stringify([done.length, p2, w2]));
  const enBatch = await fetch(BASE + B, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' }, body: JSON.stringify({ items: [item(plain, 'disco')] }) });
  check('Light batch: message translated', enBatch.status === 400 && (await enBatch.json()).message === 'Unknown animation.');
  await must('DELETE', `/map/stage/${fStageId}/lights/${fLight.id}`, admin.token);
  for (const l of [plain, waves]) await must('DELETE', `${L}/${l.id}`, gm.token);
}

// ---------- character name, type and owner ----------
{
  const base = { type: { id: typeId }, campaign: { id: camp.id } };
  check('Character: create with an empty name refused (400)', (await st('POST', '/character', gm.token, { ...base, name: '   ' })) === 400);
  check('Character: create without a type refused (400, not 500)', (await st('POST', '/character', gm.token, { name: 'SvNoType', campaign: { id: camp.id } })) === 400);
  const made = (await must('POST', '/character', gm.token, { ...base, name: '  SvName  ', owner: { id: player.user.id } })).dto;
  check('Character: name trimmed on create', made.name === 'SvName', made.name);
  const seen = (await must('GET', `/character/all/campaign/${camp.id}`, player.token)).find((c) => c.id === made.id);
  check('Character: owner sent to members without private data (no email)', seen?.owner?.id === player.user.id && !('email' in seen.owner) && !('roles' in seen.owner),
    JSON.stringify(Object.keys(seen?.owner ?? {})));
  const toks = await must('GET', `/token/all/stage/${stageId}`, player.token);
  check('Token: character owner without private data (no email)', toks.every((t) => !t.character?.owner || !('email' in t.character.owner)));
  const body = { ...made, ...base };
  check('Character: rename to an empty name refused (400)', (await st('PUT', '/character', gm.token, { ...body, name: '' })) === 400);
  check('Character: name kept after a refused rename', ((x) => (x.dto ?? x).name === 'SvName')(await must('GET', `/character/${made.id}`, gm.token)));
  delete body.owner;
  await must('PUT', '/character', gm.token, body);
  check('Character: owner removed when none is sent (back to the GM)', ((x) => !(x.dto ?? x).owner?.id)(await must('GET', `/character/${made.id}`, gm.token)));
}

// ---------- condition definitions (admin) ----------
{
  const def = { key: `sv-cond-${run}`, label: 'SvCond', iconMdi: 'mdi-skull', color: '#AA0000', animationType: 'pulse', animationSpeed: 'slow', showAura: true, auraSize: 'small' };
  check('Conditions: player cannot create (403)', (await st('POST', '/admin/conditions', player.token, def)) === 403);
  const created = await http('POST', '/admin/conditions', gm.token, def);
  check('Conditions: Admin role creates, color normalised', created.status === 200 && created.data.color === '#aa0000', JSON.stringify(created.data));
  check('Conditions: duplicate key (409)', (await st('POST', '/admin/conditions', gm.token, def)) === 409);
  for (const [name, patch] of [['empty label', { label: ' ' }], ['bad key', { key: 'Avec Espace' }], ['bad colour', { color: 'red' }],
    ['bad icon', { iconMdi: 'skull' }], ['unknown animation', { animationType: 'dance' }], ['unknown aura', { auraSize: 'huge' }]]) {
    check(`Conditions: ${name} refused (400)`, (await st('POST', '/admin/conditions', gm.token, { ...def, key: `sv-x-${run}`, ...patch })) === 400);
  }
  const id = created.data.id;
  check('Conditions: key cannot change (400)', (await st('PUT', `/admin/conditions/${id}`, gm.token, { ...def, key: `sv-other-${run}` })) === 400);
  const updated = await http('PUT', `/admin/conditions/${id}`, gm.token, { ...def, label: 'SvCond2' });
  check('Conditions: update', updated.status === 200 && updated.data.label === 'SvCond2');
  const tok = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === goblin.id);
  await must('POST', `/token/${tok.id}/conditions`, gm.token, { conditionDefinitionId: id });
  const listed = (await must('GET', '/admin/conditions', gm.token)).find((d) => d.id === id);
  check('Conditions: usage count', listed?.usageCount === 1, JSON.stringify(listed));
  check('Conditions: delete (200)', (await st('DELETE', `/admin/conditions/${id}`, gm.token)) === 200);
  const after = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.id === tok.id);
  check('Conditions: deleted definition removed from tokens', !after.conditions.some((c) => c.conditionDefinitionId === id || c.conditionDefinition?.id === id));
  check('Conditions: delete unknown (404)', (await st('DELETE', `/admin/conditions/${missingId}`, gm.token)) === 404);
}

// ---------- campaign invitation link ----------
const INV = `/campaign/${camp.id}/invite`;
const memberOf = async (token) => (await st('GET', `/journal/campaign/${camp.id}`, token)) === 200;
check('Campaign invite: none yet', (await must('GET', INV, gm.token)).token === null);
check('Campaign invite: unknown campaign refused (403)', (await st('GET', `/campaign/${missingId}/invite`, gm.token)) === 403 && (await st('POST', `/campaign/${missingId}/invite`, gm.token)) === 403);
check('Campaign invite: unknown token (404)', (await st('POST', `/campaign/join/nope-${run}`, joiner.token)) === 404);
check('Campaign invite: player cannot read (403)', (await st('GET', INV, player.token)) === 403);
check('Campaign invite: player cannot create (403)', (await st('POST', INV, player.token)) === 403);
const t1 = (await must('POST', INV, gm.token)).token;
check('Campaign invite: created and readable', typeof t1 === 'string' && t1.length > 20 && (await must('GET', INV, gm.token)).token === t1);
const t2 = (await must('POST', INV, gm.token)).token;
check('Campaign invite: new link replaces the old one', t2 !== t1 && (await must('GET', INV, gm.token)).token === t2);
check('Campaign invite: old link refused (404)', (await st('POST', `/campaign/join/${t1}`, joiner.token)) === 404);
check('Campaign invite: joiner not a member before', !(await memberOf(joiner.token)));
const preview = await must('GET', `/campaign/join/${t2}`, joiner.token);
check('Campaign invite: preview names the campaign, world and GM', preview.campaignId === camp.id && preview.campaignName === 'SVC'
  && !!preview.worldName && !!preview.gmPseudo && preview.alreadyMember === false, JSON.stringify(preview));
check('Campaign invite: preview gives the scenery (game system, no ambiance yet)', preview.gameSystemKey === 'simple-jdr' && (preview.ambianceKey ?? null) === null, JSON.stringify(preview));
await must('PUT', `/campaign/${camp.id}/ambiance`, gm.token, { ambianceKey: 'crypte' });
check('Campaign invite: preview gives the campaign ambiance', (await must('GET', `/campaign/join/${t2}`, joiner.token)).ambianceKey === 'crypte');
await must('PUT', `/campaign/${camp.id}/ambiance`, gm.token, { ambianceKey: null });
check('Campaign invite: preview of an old link (404)', (await st('GET', `/campaign/join/${t1}`, joiner.token)) === 404);
check('Campaign invite: preview says a member is already in', (await must('GET', `/campaign/join/${t2}`, player.token)).alreadyMember === true);
const joined = await http('POST', `/campaign/join/${t2}`, joiner.token);
check('Campaign invite: join', joined.status === 200 && joined.data.campaignId === camp.id && (await memberOf(joiner.token)));
check('Campaign invite: join twice is a no-op', (await st('POST', `/campaign/join/${t2}`, joiner.token)) === 200);
check('Campaign invite: owner join is a no-op', (await st('POST', `/campaign/join/${t2}`, gm.token)) === 200);
const players = await must('GET', `/campaign/player/all/${camp.id}`, gm.token);
const rows = (Array.isArray(players) ? players : []).filter((p) => (p.user?.id ?? p.id ?? p.userId) === joiner.user.id);
check('Campaign invite: joiner added once, as Player', rows.length === 1, JSON.stringify(rows));

// ---------- campaign members and settings: checked values ----------
{
  const PL = '/campaign/player';
  const owner = (await must('GET', `/campaign/player/all/${camp.id}`, gm.token)).find((p) => p.id === gm.user.id);
  check('Members: world owner listed as "Owner"', owner?.campaignRole === 'Owner');
  check('Members: unknown role refused on add (400)', (await st('POST', PL, gm.token, { idCampaign: camp.id, pseudo: P('outsider'), role: 'Roi' })) === 400);
  check('Members: numeric role refused (400)', (await st('PUT', `${PL}/role`, gm.token, { idCampaign: camp.id, idPlayer: player2.user.id, role: '7' })) === 400);
  check('Members: unknown pseudo (404)', (await st('POST', PL, gm.token, { idCampaign: camp.id, pseudo: 'nobody-' + run, role: 'Player' })) === 404);
  check('Members: add by pseudo', (await st('POST', PL, gm.token, { idCampaign: camp.id, pseudo: P('outsider'), role: 'Observer' })) === 200
    && (await must('GET', `/campaign/player/all/${camp.id}`, gm.token)).some((p) => p.id === outsider.user.id && p.campaignRole === 'Observer'));
  check('Members: already a member (409)', (await st('POST', PL, gm.token, { idCampaign: camp.id, pseudo: P('outsider'), role: 'Player' })) === 409);
  check('Members: owner already GM (409)', (await st('POST', PL, gm.token, { idCampaign: camp.id, idPlayer: gm.user.id, role: 'Player' })) === 409);
  check('Members: player cannot add (403)', (await st('POST', PL, player.token, { idCampaign: camp.id, pseudo: P('joiner'), role: 'Player' })) === 403);
  check('Members: owner cannot be removed (400)', (await st('DELETE', PL, gm.token, { idCampaign: camp.id, idPlayer: gm.user.id })) === 400);
  check('Members: owner role cannot change (400)', (await st('PUT', `${PL}/role`, gm.token, { idCampaign: camp.id, idPlayer: gm.user.id, role: 'Player' })) === 400);
  check('Members: removed', (await st('DELETE', PL, gm.token, { idCampaign: camp.id, idPlayer: outsider.user.id })) === 200);
  check('Members: removing a non-member (404)', (await st('DELETE', PL, gm.token, { idCampaign: camp.id, idPlayer: outsider.user.id })) === 404);
  const profile = (body) => st('PUT', `${PL}/profile`, gm.token, { idCampaign: camp.id, idPlayer: player2.user.id, ...body });
  check('Members: colour must be #RRGGBB (400)', (await profile({ color: 'red; background:url(x)', pronouns: null })) === 400);
  check('Members: pronouns over 40 characters (400)', (await profile({ color: null, pronouns: 'x'.repeat(41) })) === 400);
  check('Members: valid colour and pronouns', (await profile({ color: '#1A2b3C', pronouns: ' iel ' })) === 200
    && (await must('GET', `/campaign/player/all/${camp.id}`, gm.token)).some((p) => p.id === player2.user.id && p.color === '#1A2b3C' && p.pronouns === 'iel'));
  check('Members: owner can set their own colour', (await st('PUT', `${PL}/profile`, gm.token, { idCampaign: camp.id, idPlayer: gm.user.id, color: '#FF8800', pronouns: 'il' })) === 200);
  const ownerAfter = (await must('GET', `/campaign/player/all/${camp.id}`, gm.token)).filter((p) => p.id === gm.user.id);
  check('Members: owner listed once, still "Owner", with the colour', ownerAfter.length === 1 && ownerAfter[0].campaignRole === 'Owner' && ownerAfter[0].color === '#FF8800');
  const colourEn = await fetch(BASE + `${PL}/profile`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' }, body: JSON.stringify({ idCampaign: camp.id, idPlayer: player2.user.id, color: 'blue' }) });
  check('Members: colour message translated', colourEn.status === 400 && (await colourEn.json()).message === 'The colour must be in the #RRGGBB format.');
  const campaign = await must('GET', `/campaign/${camp.id}`, gm.token);
  check('Campaign: empty name refused (400)', (await st('PUT', '/campaign', gm.token, { ...campaign, id: camp.id, name: '   ' })) === 400);
  check('Campaign: name kept', (await must('GET', `/campaign/${camp.id}`, gm.token)).name === campaign.name);
  check('Settings: unknown initiative mode refused (400)', (await st('PUT', `/campaign/${camp.id}/settings`, gm.token, { combat: { initiativeMode: 'chaos', showHpToPlayers: true } })) === 400);
}

// ---------- game systems ----------
const pub = await must('GET', '/gamesystems', player.token);
check('Game systems: public list sorted, with flags',
  Array.isArray(pub) && pub.length > 0 && pub.every((g) => typeof g.isVisible === 'boolean' && typeof g.isDeprecated === 'boolean')
  && pub.every((g, i) => i === 0 || pub[i - 1].sortOrder <= g.sortOrder));
check('Game systems: simple-jdr has an implementation', pub.some((g) => g.key === 'simple-jdr' && g.hasImplementation === true));
check('Game systems: one per system in the code, named by it (no stored docs)',
  ['simple-jdr', 'vestigia', 'les-cendres', 'generic', 'srd5e'].every((k) => pub.some((g) => g.key === k))
  && pub.find((g) => g.key === 'vestigia')?.label === 'Vestigia'
  && pub.every((g) => !('rulesContent' in g) && !('iconUrl' in g) && !('description' in g)), JSON.stringify(pub));
check('Game systems: admin list refused to non-SuperAdmin (403)',
  (await st('GET', '/gamesystems/admin', player.token)) === 403 && (await st('GET', '/gamesystems/admin', gm.token)) === 403);
const all = await must('GET', '/gamesystems/admin', admin.token);
check('Game systems: admin list contains the public ones', pub.every((g) => all.some((a) => a.id === g.id)));
const gs = pub[0];
const gsBody = (over) => ({ isVisible: gs.isVisible, isDeprecated: gs.isDeprecated, ...over });
check('Game systems: update refused to non-SuperAdmin (403)', (await st('PUT', `/gamesystems/${gs.id}`, gm.token, gsBody({}))) === 403);
const gsMissing = await http('PUT', `/gamesystems/${missingId}`, admin.token, gsBody({}));
check('Game systems: update unknown (404)', gsMissing.status === 404 && typeof gsMissing.data?.message === 'string', JSON.stringify(gsMissing));
const hidden = await http('PUT', `/gamesystems/${gs.id}`, admin.token, gsBody({ isVisible: false }));
check('Game systems: update returns the new values',
  hidden.status === 200 && hidden.data.isVisible === false && hidden.data.key === gs.key && hidden.data.label === gs.label
  && hidden.data.sortOrder === gs.sortOrder && hidden.data.hasImplementation === gs.hasImplementation, JSON.stringify(hidden.data));
// Campaigns already using it must still find it: the public list keeps it, flagged.
check('Game systems: hidden one stays in the public list, flagged',
  (await must('GET', '/gamesystems', player.token)).some((g) => g.id === gs.id && g.isVisible === false));
const campBody = (key) => ({ name: `SvSys-${run}`, description: '', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: key });
check('Game systems: campaign with a hidden system refused (400)', (await st('POST', '/campaign', gm.token, campBody(gs.key))) === 400);
await must('PUT', `/gamesystems/${gs.id}`, admin.token, gsBody({}));
check('Game systems: campaign with an unknown system refused (400)', (await st('POST', '/campaign', gm.token, campBody('nope-' + run))) === 400);
const deprecated = await http('PUT', `/gamesystems/${gs.id}`, admin.token, gsBody({ isDeprecated: true }));
check('Game systems: campaign with a deprecated system refused (400)',
  deprecated.status === 200 && (await st('POST', '/campaign', gm.token, campBody(gs.key))) === 400);
await must('PUT', `/gamesystems/${gs.id}`, admin.token, gsBody({}));
const campDto = await must('GET', `/campaign/${camp.id}`, gm.token);
const otherKey = all.find((g) => g.key !== campDto.gameSystemKey)?.key;
check('Game systems: a campaign cannot change system (400)',
  (await st('PUT', '/campaign', gm.token, { ...campDto, worldId: world.id, world: { id: world.id }, gameSystemKey: otherKey })) === 400);
check('Game systems: same system on update still accepted (200)',
  (await st('PUT', '/campaign', gm.token, { ...campDto, worldId: world.id, world: { id: world.id } })) === 200);
{
  // The settings form sends no system: a campaign on another system than the default must still save.
  const other = all.find((g) => g.key !== 'simple-jdr' && g.isVisible && !g.isDeprecated)?.key;
  const oc = await must('POST', '/campaign', gm.token, { name: P('gs-other'), description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: other });
  check('Game systems: update without the system keeps it (200)',
    (await st('PUT', '/campaign', gm.token, { id: oc.id, worldId: world.id, name: P('gs-other2'), description: 'd', tags: '', isPublic: false })) === 200
    && (await must('GET', `/campaign/${oc.id}`, gm.token)).gameSystemKey === other, other);
  await must('DELETE', `/campaign/${oc.id}`, gm.token);
}
const ids = all.map((g) => g.id);
const gsOrder = await http('PUT', '/gamesystems/order', admin.token, { ids: [...ids].reverse() });
check('Game systems: reorder', gsOrder.status === 200 && gsOrder.data.map((g) => g.id).join() === [...ids].reverse().join(), JSON.stringify(gsOrder.data?.map?.((g) => g.key)));
check('Game systems: reorder needs every id (400)', (await st('PUT', '/gamesystems/order', admin.token, { ids: ids.slice(1) })) === 400);
check('Game systems: reorder refused to non-SuperAdmin (403)', (await st('PUT', '/gamesystems/order', gm.token, { ids })) === 403);
await must('PUT', '/gamesystems/order', admin.token, { ids });
check('Game systems: restored', (await must('GET', '/gamesystems', player.token)).some((g) => g.id === gs.id && g.description === gs.description));

// ---------- character types ----------
{
  // Each account has its own types; a new account starts with the default ones.
  const mine = await must('GET', '/characterType/mine', player.token);
  check('Character types: a new account gets the default types', ['Personnage joueur', 'PNJ', 'Créature'].every((n) => mine.some((x) => x.name === n)),
    JSON.stringify(mine.map((x) => x.name)));
  const gmTypes = await must('GET', '/characterType/mine', gm.token);
  check('Character types: only one\'s own types listed', gmTypes.some((x) => x.id === typeId) && !gmTypes.some((x) => x.id === fTypeId));
  check('Character types: count of characters using it', gmTypes.find((x) => x.id === typeId)?.characterCount >= 1);
  check('Character types: any account creates its own (200)', (await st('POST', '/characterType', player.token, { name: `PlayerType-${run}` })) === 200);
  check('Character types: empty name refused (400)', (await st('POST', '/characterType', gm.token, { name: '  ' })) === 400);
  check('Character types: duplicate of one\'s own, any case (409)', (await st('POST', '/characterType', gm.token, { name: `svtype-${run}`.toUpperCase() })) === 409);
  const extra = (await must('POST', '/characterType', gm.token, { name: `SvExtra-${run}` })).id;
  check('Character types: rename to a taken name (409)', (await st('PUT', '/characterType', gm.token, { id: extra, name: `SvType-${run}` })) === 409);
  check('Character types: rename unknown (404)', (await st('PUT', '/characterType', gm.token, { id: missingId, name: 'x' })) === 404);
  const renamed = await http('PUT', '/characterType', gm.token, { id: extra, name: ` SvRenamed-${run} ` });
  check('Character types: rename (trimmed)', renamed.status === 200 && (await must('GET', `/characterType/${extra}`, gm.token)).name === `SvRenamed-${run}`);
  check('Character types: another account\'s type is not seen (404)', (await st('GET', `/characterType/${typeId}`, admin.token)) === 404);
  check('Character types: another account\'s type cannot be renamed (404)', (await st('PUT', '/characterType', admin.token, { id: typeId, name: 'pwned' })) === 404);
  check('Character types: another account\'s type cannot be deleted (404)', (await st('DELETE', `/characterType/${typeId}?replacementId=${fTypeId}`, admin.token)) === 404);
  // A campaign uses its world owner's types; the server refuses another account's.
  const campTypes = await must('GET', `/characterType/campaign/${camp.id}`, player.token);
  check('Character types: a campaign lists its world owner\'s types (member)', campTypes.some((x) => x.id === typeId) && !campTypes.some((x) => x.id === fTypeId));
  check('Character types: campaign types refused to a non-member (403)', (await st('GET', `/characterType/campaign/${camp.id}`, admin.token)) === 403);
  check('Character types: another account\'s type refused for a character (400)',
    (await st('POST', '/character', gm.token, { name: 'SvWrongType', type: { id: fTypeId }, campaign: { id: camp.id } })) === 400);
  // Deleting a used type: its characters move to a replacement.
  const doomed = (await must('POST', '/characterType', gm.token, { name: `SvDoomed-${run}` })).id;
  const moved = (await must('POST', '/character', gm.token, { name: 'SvMoved', type: { id: doomed }, campaign: { id: camp.id } })).dto;
  check('Character types: a used type needs a replacement (400)', (await st('DELETE', `/characterType/${doomed}`, gm.token)) === 400);
  check('Character types: replacement cannot be itself (400)', (await st('DELETE', `/characterType/${doomed}?replacementId=${doomed}`, gm.token)) === 400);
  check('Character types: replacement must be one\'s own (404)', (await st('DELETE', `/characterType/${doomed}?replacementId=${fTypeId}`, gm.token)) === 404);
  check('Character types: delete with a replacement (200)', (await st('DELETE', `/characterType/${doomed}?replacementId=${extra}`, gm.token)) === 200);
  check('Character types: its characters moved, none lost', (await must('GET', `/character/${moved.id}`, gm.token)).type?.id === extra);
  const unused = (await must('POST', '/characterType', gm.token, { name: `SvTmp-${run}` })).id;
  check('Character types: delete unused (200)', (await st('DELETE', `/characterType/${unused}`, gm.token)) === 200);
  check('Character types: delete unknown (404)', (await st('DELETE', `/characterType/${missingId}`, gm.token)) === 404);
}

// ---------- server messages in the user's language (Accept-Language) ----------
{
  const call = async (method, path, lang, body) => {
    const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}`, ...(lang ? { 'Accept-Language': lang } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  const fr = await call('POST', '/characterType', null, { name: ' ' });
  const en = await call('POST', '/characterType', 'en', { name: ' ' });
  check('Messages: French by default', fr.status === 400 && fr.data?.message === 'Le nom du type est obligatoire (50 caractères au plus).', JSON.stringify(fr.data));
  check('Messages: error translated for English', en.status === 400 && en.data?.message === 'The type name is required (50 characters at most).', JSON.stringify(en.data));
  const used = await call('DELETE', `/characterType/${fTypeId}`, 'en-GB,en;q=0.9');
  check('Messages: refusal translated (used type, no replacement)', used.status === 400 && used.data?.message === 'This type is in use: choose the type that replaces it.', JSON.stringify(used.data));
  const tmp = (await must('POST', '/characterType', admin.token, { name: `SvLang-${run}` })).id;
  const del = await call('DELETE', `/characterType/${tmp}`, 'en');
  check('Messages: success message translated', del.status === 200 && del.data?.message === 'Type deleted.', JSON.stringify(del.data));
  const dto = await call('GET', '/characterType/all', 'en');
  check('Messages: DTO responses untouched', Array.isArray(dto.data) && dto.data.length > 0);
}

// ---------- combat: turn order ----------
const CB = `/campaign/${camp.id}/combat`;
const fight = await must('POST', CB, gm.token, {});
const addP = async (name, initiative) => (await must('POST', `${CB}/${fight.id}/participants`, gm.token,
  { name, initiative, currentHp: 5, maxHp: 5, hpVisible: true })).id;
const [pa, pb, pc] = [await addP('A', 15), await addP('B', 10), await addP('C', 5)];
await must('POST', `${CB}/${fight.id}/next-turn`, gm.token); // B's turn
const ORDER = `${CB}/${fight.id}/participants/order`;
const namesInOrder = (sess) => [...sess.participants].sort((x, y) => x.order - y.order).map((x) => x.name).join('');
const reordered = await http('PUT', ORDER, gm.token, { participantIds: [pc, pa, pb] });
const turnOf = (sess) => [...sess.participants].sort((x, y) => x.order - y.order)[sess.currentTurnIndex]?.name;
check('Combat order: GM reorders', reordered.status === 200 && namesInOrder(reordered.data) === 'CAB', JSON.stringify(reordered.data?.participants?.map((x) => [x.name, x.order])));
check('Combat order: current turn stays with B', turnOf(reordered.data) === 'B' && reordered.data.currentTurnIndex === 2, String(reordered.data?.currentTurnIndex));
check('Combat order: initiative untouched', reordered.data.participants.find((x) => x.id === pc)?.initiative === 5);
const fetched = await must('GET', CB, player.token);
check('Combat order: persisted', namesInOrder(fetched) === 'CAB' && turnOf(fetched) === 'B');
check('Combat order: player refused (403)', (await st('PUT', ORDER, player.token, { participantIds: [pa, pb, pc] })) === 403);
check('Combat order: missing participant (400)', (await st('PUT', ORDER, gm.token, { participantIds: [pa, pb] })) === 400);
check('Combat order: duplicate (400)', (await st('PUT', ORDER, gm.token, { participantIds: [pa, pa, pb] })) === 400);
check('Combat order: foreign id (400)', (await st('PUT', ORDER, gm.token, { participantIds: [pa, pb, missingId] })) === 400);
check('Combat order: session of another campaign (404)', (await st('PUT', `/campaign/${fCamp.id}/combat/${fight.id}/participants/order`, admin.token, { participantIds: [pa, pb, pc] })) === 404);
const next = await must('POST', `${CB}/${fight.id}/next-turn`, gm.token);
check('Combat order: next turn follows the new order (B -> C, new round)', turnOf(next) === 'C' && next.roundNumber === 2, `${turnOf(next)} r${next.roundNumber}`);
await must('DELETE', `${CB}/${fight.id}`, gm.token);
check('Combat order: ended session refused (409)', (await st('PUT', ORDER, gm.token, { participantIds: [pa, pb, pc] })) === 409);

// ---------- combat: removal keeps the turn, join placement, HP mirror ----------
{
  const fr = await must('POST', CB, gm.token, {});
  const addR = async (name, initiative) => (await must('POST', `${CB}/${fr.id}/participants`, gm.token,
    { name, initiative, currentHp: 5, maxHp: 5, hpVisible: true })).id;
  const [w, , y, z] = [await addR('W', 15), await addR('X', 10), await addR('Y', 5), await addR('Z', 1)];
  await must('POST', `${CB}/${fr.id}/next-turn`, gm.token);
  await must('POST', `${CB}/${fr.id}/next-turn`, gm.token); // Y's turn
  const del = (id) => must('DELETE', `${CB}/${fr.id}/participants/${id}`, gm.token);
  const orders = (sess) => [...sess.participants].sort((a, b) => a.order - b.order).map((p) => p.order).join('');
  await del(w);
  let s = await must('GET', CB, gm.token);
  check('Combat remove: earlier participant removed, the turn stays with Y', turnOf(s) === 'Y' && orders(s) === '012', `${turnOf(s)} ${orders(s)}`);
  await del(y);
  s = await must('GET', CB, gm.token);
  check('Combat remove: the playing one removed, the next one plays', turnOf(s) === 'Z' && s.roundNumber === 1, `${turnOf(s)} r${s.roundNumber}`);
  await del(z);
  s = await must('GET', CB, gm.token);
  check('Combat remove: the last one removed while playing, first one plays, new round', turnOf(s) === 'X' && s.roundNumber === 2, `${turnOf(s)} r${s.roundNumber}`);

  // X (10) then Q (20) added by hand: the order is X, Q. A token at 15 joins before the first lower one (X).
  await addR('Q', 20);
  const joiner = (await must('POST', '/character', gm.token, { name: 'SvJoiner', type: { id: typeId }, campaign: { id: camp.id } })).dto;
  await must('PUT', `/character/${joiner.id}/sheet`, gm.token, { pvCurrent: 7 });
  await must('POST', `/token/${joiner.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  const joinTok = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === joiner.id);
  // The server rolls (1..20 here): before X (10) when higher, else after Q (the order is X, Q).
  const joinedRes = await must('POST', `${CB}/${fr.id}/join`, gm.token, { tokenId: joinTok.id, initiative: 15 });
  s = joinedRes.session;
  const expectedOrder = joinedRes.roll.total > 10 ? 'SvJoinerXQ' : 'XQSvJoiner';
  check('Combat join: placed before the first lower initiative, orders 0..n-1', namesInOrder(s) === expectedOrder && orders(s) === '012' && turnOf(s) === 'X', `${joinedRes.roll.total} ${namesInOrder(s)} ${orders(s)} ${turnOf(s)}`);
  const jp = s.participants.find((p) => p.characterId === joiner.id);
  check('Combat join: HP mirror filled from the sheet', jp.currentHp === 7 && jp.maxHp > 0, `${jp.currentHp}/${jp.maxHp}`);
  await must('DELETE', `${CB}/${fr.id}`, gm.token);
}

// ---------- combat: damage / heal ----------
{
  // Player-owned character with a sheet and a token; an NPC participant without token.
  const hero = (await must('POST', '/character', gm.token, { name: 'SvHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
  await must('PUT', `/character/${hero.id}/sheet`, gm.token, { pvCurrent: 20 });
  await must('POST', `/token/${hero.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  const heroTok = (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === hero.id);
  const fightHp = await must('POST', CB, gm.token, {});
  const HP = `${CB}/${fightHp.id}/hp`;
  await must('POST', `${CB}/${fightHp.id}/join`, player.token, { tokenId: heroTok.id, initiative: 12 });
  const orcId = (await must('POST', `${CB}/${fightHp.id}/participants`, gm.token, { name: 'SvOrc', initiative: 8, currentHp: 10, maxHp: 10, hpVisible: true })).id;
  const sess = await must('GET', CB, gm.token);
  const heroP = sess.participants.find((x) => x.characterId === hero.id).id;
  const hpOf = (s, id) => s.participants.find((x) => x.id === id).currentHp;
  const sheetHp = async () => JSON.parse((await must('GET', `/character/${hero.id}`, gm.token)).dto?.sheetData ?? (await must('GET', `/character/${hero.id}`, gm.token)).sheetData).pvCurrent;
  const hpBody = (ids, amount, kind) => ({ participantIds: ids, amount, kind });

  let r = await http('POST', HP, gm.token, hpBody([orcId], 7, 'damage'));
  check('Combat HP: GM damages an NPC', r.status === 200 && hpOf(r.data, orcId) === 3, JSON.stringify(r.data?.participants?.map((x) => [x.name, x.currentHp])));
  r = await http('POST', HP, gm.token, hpBody([orcId], 50, 'heal'));
  check('Combat HP: heal capped at max', r.status === 200 && hpOf(r.data, orcId) === 10);
  r = await http('POST', HP, gm.token, hpBody([orcId], 99, 'damage'));
  check('Combat HP: damage floored at 0', r.status === 200 && hpOf(r.data, orcId) === 0);

  // Player on their own character, campaign setting "players edit characters" off.
  r = await http('POST', HP, player.token, hpBody([heroP], 5, 'damage'));
  check('Combat HP: player damages own character (sheet + mirror)', r.status === 200 && (await sheetHp()) === 15 && hpOf(r.data, heroP) === 15, `${r.status} sheet ${await sheetHp()}`);
  r = await http('POST', HP, player.token, hpBody([heroP], 2, 'heal'));
  check('Combat HP: player heals own character', r.status === 200 && (await sheetHp()) === 17);
  check('Combat HP: player refused on an NPC (403)', (await st('POST', HP, player.token, hpBody([orcId], 1, 'heal'))) === 403);
  check('Combat HP: mixed targets refused as a whole (403, nothing written)',
    (await st('POST', HP, player.token, hpBody([heroP, orcId], 1, 'damage'))) === 403 && (await sheetHp()) === 17);
  check('Combat HP: other player refused (403)', (await st('POST', HP, player2.token, hpBody([heroP], 1, 'damage'))) === 403);
  check('Combat HP: outsider refused (403)', (await st('POST', HP, outsider.token, hpBody([heroP], 1, 'damage'))) === 403);
  check('Combat HP: bad kind / amount / id (400)',
    (await st('POST', HP, gm.token, hpBody([orcId], 1, 'kill'))) === 400
    && (await st('POST', HP, gm.token, hpBody([orcId], 0, 'damage'))) === 400
    && (await st('POST', HP, gm.token, hpBody([missingId], 1, 'damage'))) === 400
    && (await st('POST', HP, gm.token, hpBody([], 1, 'damage'))) === 400);
  check('Combat HP: session of another campaign (404)', (await st('POST', `/campaign/${fCamp.id}/combat/${fightHp.id}/hp`, admin.token, hpBody([orcId], 1, 'damage'))) === 404);

  // Chat log: public while HP are shown.
  const logs = (list, type) => list.filter((m) => m.messageType === type).map((m) => m.content);
  check('Combat HP: public log line', logs(await msgs(player.token), 4).includes('5 dégâts : SvHero (20 → 15)'), JSON.stringify(logs(await msgs(player.token), 4)));
  check('Combat HP: heal log line', logs(await msgs(gm.token), 4).includes('2 PV soignés : SvHero (15 → 17)'));
  await fetch(BASE + HP, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en-US', Authorization: `Bearer ${gm.token}` }, body: JSON.stringify(hpBody([orcId], 1, 'damage')) });
  check('Combat HP: log line in the language of whoever acts', logs(await msgs(gm.token), 4).includes('1 damage: SvOrc (0 → 0)'), JSON.stringify(logs(await msgs(gm.token), 4)));

  // HP hidden from players: log for GMs + author only.
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, { permissions: { playersCanMoveTokens: true, playersCanRollDice: true, playersCanEditCharacters: false }, combat: { showHpToPlayers: false }, gameplay: {} });
  await must('POST', HP, gm.token, hpBody([orcId], 4, 'heal'));
  await must('POST', HP, player.token, hpBody([heroP], 1, 'damage'));
  const gmLogs = logs(await msgs(gm.token), 5);
  check('Combat HP: hidden log seen by GM', gmLogs.includes('4 PV soignés : SvOrc (0 → 4)') && gmLogs.includes('1 dégâts : SvHero (17 → 16)'), JSON.stringify(gmLogs));
  check('Combat HP: hidden log: author sees own, not the GM one',
    JSON.stringify(logs(await msgs(player.token), 5)) === JSON.stringify(['1 dégâts : SvHero (17 → 16)']), JSON.stringify(logs(await msgs(player.token), 5)));
  check('Combat HP: hidden log not seen by another player', logs(await msgs(player2.token), 5).length === 0);
  // Hidden HP never leave the server for players (the screen hiding them protects nothing).
  const hpPair = (sess, id) => { const x = sess.participants.find((q) => q.id === id); return `${x.currentHp}/${x.maxHp}`; };
  const gmView = await must('GET', CB, gm.token);
  check('Combat HP hidden: GM still gets every HP', hpPair(gmView, orcId) === '4/10' && hpPair(gmView, heroP).startsWith('16/'), `${hpPair(gmView, orcId)} ${hpPair(gmView, heroP)}`);
  const plView = await must('GET', CB, player.token);
  check('Combat HP hidden: player gets no NPC HP, keeps their own', hpPair(plView, orcId) === '0/0' && hpPair(plView, heroP).startsWith('16/'), `${hpPair(plView, orcId)} ${hpPair(plView, heroP)}`);
  check('Combat HP hidden: another player gets no HP of that character', hpPair(await must('GET', CB, player2.token), heroP) === '0/0');
  r = await http('POST', HP, player.token, hpBody([heroP], 1, 'heal'));
  check('Combat HP hidden: answer to a player has no NPC HP', r.status === 200 && hpPair(r.data, orcId) === '0/0' && hpPair(r.data, heroP).startsWith('17/'), r.status + ' ' + JSON.stringify(r.data?.participants?.map((x) => [x.name, x.currentHp])));
  await must('PUT', `/campaign/${camp.id}/settings`, gm.token, settings(true));
  await must('DELETE', `${CB}/${fightHp.id}`, gm.token);
}

// ---------- playlist: what is playing survives a reload, loops, stop on deletion ----------
{
  const PL = `/playlist/campaign/${camp.id}`;
  const list = (await must('POST', PL, gm.token, { name: 'SvMusique' })).dto;
  const t1 = (await must('POST', `/playlist/${list.id}/tracks`, gm.token, { title: 'SvPiste 1', sourceType: 'youtube', youtubeUrl: 'https://youtu.be/abc' })).dto;
  await must('POST', `/playlist/${list.id}/tracks`, gm.token, { title: 'SvPiste 2', sourceType: 'youtube', youtubeUrl: 'https://youtu.be/def' });
  check('Playlist now: nothing playing (204)', (await st('GET', `${PL}/now`, player.token)) === 204);
  await must('POST', `${PL}/play`, gm.token, { trackId: t1.id, loopTrack: false, loopPlaylist: true });
  const now = await must('GET', `${PL}/now`, player.token);
  check('Playlist now: a member gets the track and its loops', now.track?.id === t1.id && now.loopPlaylist === true && now.loopTrack === false && now.elapsedSeconds >= 0, JSON.stringify(now));
  check('Playlist now: outsider refused (403)', (await st('GET', `${PL}/now`, outsider.token)) === 403);
  check('Playlist loops: player refused (403)', (await st('PUT', `${PL}/loops`, player.token, { loopTrack: true, loopPlaylist: false })) === 403);
  await must('PUT', `${PL}/loops`, gm.token, { loopTrack: true, loopPlaylist: false });
  const looped = await must('GET', `${PL}/now`, player.token);
  check('Playlist loops: changed while playing', looped.loopTrack === true && looped.loopPlaylist === false);
  await must('DELETE', `/playlist/${list.id}/tracks/${t1.id}`, gm.token);
  check('Playlist: deleting the track playing stops it', (await st('GET', `${PL}/now`, player.token)) === 204);
  check('Playlist loops: nothing playing (409)', (await st('PUT', `${PL}/loops`, gm.token, { loopTrack: true, loopPlaylist: true })) === 409);
  await must('DELETE', `/playlist/${list.id}`, gm.token);
}

// ---------- maps and levels: validation, default size, players' stage on deletion ----------
{
  const mapBody = (extra) => ({ name: 'SvMap', description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id }, ...extra });
  check('Map: empty name refused (400)', (await st('POST', '/map', gm.token, mapBody({ name: '  ' }))) === 400);
  check('Map: grid below 10 refused (400)', (await st('POST', '/map', gm.token, mapBody({ gridSize: -5 }))) === 400);
  check('Map: grid above 500 refused (400)', (await st('POST', '/map', gm.token, mapBody({ gridSize: 501 }))) === 400);
  const created = await http('POST', '/map', gm.token, mapBody({ name: 'SvDonjon ' + run }));
  check('Map: create returns the id', created.status === 200 && typeof created.data?.id === 'string' && created.data.message === 'Carte créée.', JSON.stringify(created.data));
  const allMaps = () => must('GET', `/map/${camp.id}/all`, gm.token);
  const donjon = (await allMaps()).find((m) => m.id === created.data.id);
  const lvl0 = donjon.stages[0];
  check('Map: level 0 gets a default size (30 x 20 cells)', lvl0.width === 1500 && lvl0.height === 1000, `${lvl0.width}x${lvl0.height}`);
  const stageBody = (extra) => ({ name: 'Cave', width: 800, height: 600, level: 1, ...extra });
  check('Level: empty name refused (400)', (await st('POST', `/map/stage/${donjon.id}`, gm.token, stageBody({ name: '' }))) === 400);
  check('Level: negative size refused (400)', (await st('POST', `/map/stage/${donjon.id}`, gm.token, stageBody({ width: -10 }))) === 400);
  check('Level: duplicate number refused (409)', (await st('POST', `/map/stage/${donjon.id}`, gm.token, stageBody({ level: 0 }))) === 409);
  check('Level: created without image gets the default size', (await st('POST', `/map/stage/${donjon.id}`, gm.token, stageBody({ width: 0, height: 0 }))) === 200
    && (await allMaps()).find((m) => m.id === donjon.id).stages.find((s) => s.level === 1).width === 1500);
  const cave = (await allMaps()).find((m) => m.id === donjon.id).stages.find((s) => s.level === 1);
  check('Level: renumbered onto a taken number refused (409)', (await st('PUT', '/map/stage/save/config', gm.token, { ...cave, level: 0 })) === 409);
  check('Level: saved with an empty name refused (400)', (await st('PUT', '/map/stage/save/config', gm.token, { ...cave, name: ' ' })) === 400);
  check('Level: saved with a zero size refused (400)', (await st('PUT', '/map/stage/save/config', gm.token, { ...cave, width: 0 })) === 400);
  check('Level: save keeps its own number', (await st('PUT', '/map/stage/save/config', gm.token, { ...cave, name: 'Cave 2' })) === 200);
  check('Map config: empty name refused (400)', (await st('PUT', '/map/save/config', gm.token, { ...donjon, name: '' })) === 400);
  const en = await fetch(BASE + `/map/stage/${donjon.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' }, body: JSON.stringify(stageBody({ level: 0 })) });
  check('Level: duplicate message translated', (await en.json()).message === 'Level 0 already exists on this map (SvDonjon ' + run + ').');
  // The players' stage is deleted: they are sent to another level of the same map.
  await must('POST', `/map/stage/${cave.id}/activate`, gm.token);
  await must('DELETE', `/map/stage/${cave.id}`, gm.token);
  const activeAfterLevel = (await allMaps()).flatMap((m) => m.stages).filter((s) => s.isActive).map((s) => s.id);
  check('Level delete: players moved to another level of the map', activeAfterLevel.length === 1 && activeAfterLevel[0] === lvl0.id, JSON.stringify(activeAfterLevel));
  // The map holding the players' stage is deleted: they are sent to another map.
  await must('DELETE', `/map/${donjon.id}`, gm.token);
  const activeAfterMap = (await allMaps()).flatMap((m) => m.stages).filter((s) => s.isActive).map((s) => s.id);
  check('Map delete: players moved to another map', activeAfterMap.length === 1 && activeAfterMap[0] !== lvl0.id, JSON.stringify(activeAfterMap));
}

// ---------- a player's own level when the game opens (my-stage) ----------
{
  const pc = await must('POST', '/campaign', gm.token, { name: 'SvStage ' + run, description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: pc.id, idPlayer: player.user.id, role: 'Player' });
  const mk = async (name) => (await must('POST', '/map', gm.token, { name, description: '', gridSize: 50, showGrid: true, campaign: { id: pc.id } })).id;
  const [ma, mb] = [await mk('SvA'), await mk('SvB')];
  const levels = await must('GET', `/map/${pc.id}/all`, gm.token);
  const sa = levels.find((m) => m.id === ma).stages[0].id;
  const sb = levels.find((m) => m.id === mb).stages[0].id;
  const myStage = async () => (await must('GET', `/token/campaign/${pc.id}/my-stage`, player.token)).stageId ?? null;
  const hero = (await must('POST', '/character', gm.token, { name: 'SvWanderer', type: { id: typeId }, campaign: { id: pc.id }, owner: { id: player.user.id } })).dto;
  const tokenOn = async (stageId) => (await must('GET', `/token/all/stage/${stageId}`, gm.token)).find((t) => t.character?.id === hero.id);

  await must('POST', `/map/stage/${sa}/activate`, gm.token);
  check('My level: no token = the players\' level', (await myStage()) === sa);
  await must('POST', `/token/${hero.id}/${sa}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  await sleep(20);
  await must('POST', `/map/stage/${sb}/activate`, gm.token);
  check('My level: a token left on an old map does not pull the player back', (await myStage()) === sb);
  await sleep(20);
  const old = await tokenOn(sa);
  await must('PUT', '/token', gm.token, { ...old, positionX: 100 });
  check('My level: token moved after the GM chose the level = its level', (await myStage()) === sa);
  await must('POST', `/token/${hero.id}/${sb}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  await must('PUT', '/token', gm.token, { ...old, positionX: 150 });
  check('My level: a token on the players\' level always wins', (await myStage()) === sb);
  await must('DELETE', `/campaign/${pc.id}`, gm.token);
}

// ---------- torch switch and boss characters ----------
{
  const tc = await must('POST', '/campaign', gm.token, { name: 'SvTorch ' + run, description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: tc.id, idPlayer: player.user.id, role: 'Player' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: tc.id, idPlayer: player2.user.id, role: 'Player' });
  await must('PUT', `/campaign/${tc.id}/status`, gm.token, { status: 'Active' });
  const mapId = (await must('POST', '/map', gm.token, { name: 'SvTorchMap', description: '', gridSize: 50, showGrid: true, campaign: { id: tc.id } })).id;
  const stageId = (await must('GET', `/map/${tc.id}/all`, gm.token)).find((m) => m.id === mapId).stages[0].id;
  const hero = (await must('POST', '/character', gm.token, { name: 'SvTorchBearer', type: { id: typeId }, campaign: { id: tc.id }, owner: { id: player.user.id } })).dto;
  const lit = async () => (await must('GET', `/character/${hero.id}?campaignId=${tc.id}`, gm.token)).lightEnabled;

  const mine = await http('PUT', `/character/${hero.id}/light`, player.token, { enabled: true });
  check('Torch: owner lights it', mine.status === 200 && (await lit()) === true, String(mine.status));
  check('Torch: another player cannot (403)', (await st('PUT', `/character/${hero.id}/light`, player2.token, { enabled: false })) === 403);
  check('Torch: outsider cannot (403)', (await st('PUT', `/character/${hero.id}/light`, outsider.token, { enabled: false })) === 403);
  await must('PUT', `/character/${hero.id}/light`, gm.token, { enabled: false });
  check('Torch: GM puts it out', (await lit()) === false);

  // Boss: a setting of the character (config, General), read on its tokens.
  const ogre = (await must('POST', '/character', gm.token, { name: 'SvOgre', type: { id: typeId }, campaign: { id: tc.id } })).dto;
  await must('POST', `/token/${ogre.id}/${stageId}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  const ogreToken = async (token) => (await must('GET', `/token/all/stage/${stageId}`, token)).find((t) => t.character?.id === ogre.id);
  check('Boss: off by default', (await ogreToken(gm.token)).character.isBoss === false);
  const ogreDto = await must('GET', `/character/${ogre.id}?campaignId=${tc.id}`, gm.token);
  check('Boss: player cannot set it (403)', (await st('PUT', '/character', player.token, { ...ogreDto, type: { id: typeId }, isBoss: true })) === 403);
  await must('PUT', '/character', gm.token, { ...ogreDto, type: { id: typeId }, isBoss: true });
  check('Boss: GM sets it, players read it on the token', (await ogreToken(player.token)).character.isBoss === true);
  await must('PUT', '/character', gm.token, { ...ogreDto, type: { id: typeId }, isBoss: false });
  check('Boss: GM clears it', (await must('GET', `/character/${ogre.id}?campaignId=${tc.id}`, gm.token)).isBoss === false);
  await must('DELETE', `/campaign/${tc.id}`, gm.token);
}

// ---------- character notes (sheet "Notes" tab): private / shared, author only edits ----------
{
  const hero = (await must('POST', '/character', gm.token, { name: 'SvNoteHero', type: { id: typeId }, campaign: { id: camp.id }, owner: { id: player.user.id } })).dto;
  const N = `/character/${hero.id}/notes?campaignId=${camp.id}`;
  check('Notes: empty title refused (400)', (await st('POST', N, player.token, { title: '  ', isShared: false })) === 400);
  check('Notes: too long refused (400)', (await st('POST', N, player.token, { title: 'x', content: 'a'.repeat(100001) })) === 400);
  const priv = (await must('POST', N, player.token, { title: ' Privée ', content: '<p>secret</p>', isShared: false })).note;
  check('Notes: title trimmed, author and pseudo set', priv.title === 'Privée' && priv.authorId === player.user.id && priv.authorPseudo === P('player'), JSON.stringify(priv));
  const shared = (await must('POST', N, player.token, { title: 'Partagée', content: '<p>indice</p>', isShared: true })).note;
  const pinned = (await must('POST', N, player.token, { title: 'Épinglée', isShared: true, isPinned: true })).note;
  const forOther = await must('GET', N, player2.token);
  check('Notes: another player reads shared notes only', forOther.some((n) => n.id === shared.id) && !forOther.some((n) => n.id === priv.id));
  const forAuthor = await must('GET', N, player.token);
  check('Notes: pinned first for the author, private ones included', forAuthor[0]?.id === pinned.id && forAuthor.some((n) => n.id === priv.id));
  check('Notes: GM reads every note', (await must('GET', N, gm.token)).length === 3);
  check('Notes: another player cannot edit (403)', (await st('PUT', `/character/notes/${shared.id}`, player2.token, { title: 'x', isShared: true })) === 403);
  check('Notes: the GM cannot edit a player note (403)', (await st('PUT', `/character/notes/${shared.id}`, gm.token, { title: 'x', isShared: true })) === 403);
  check('Notes: another player cannot write on this character (403)', (await st('POST', N, player2.token, { title: 'x' })) === 403);
  const edited = (await must('PUT', `/character/notes/${priv.id}`, player.token, { title: 'Privée 2', content: '<p>v2</p>', isShared: true, isPinned: false })).note;
  check('Notes: author edits title, content and sharing', edited.title === 'Privée 2' && edited.isShared === true && edited.content === '<p>v2</p>');
  check('Notes: unknown note (404)', (await st('DELETE', `/character/notes/00000000-0000-0000-0000-000000000001`, player.token)) === 404);
  for (const n of [priv, shared, pinned]) await must('DELETE', `/character/notes/${n.id}`, player.token);
  check('Notes: author deletes', (await must('GET', N, gm.token)).length === 0);
}

// ---------- roofs (covered areas: no rain / snow under them) ----------
{
  const R = `/map/stage/${stageId}/roofs`;
  const square = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 150 }, { x: 0, y: 150 }];
  check('Roofs: player cannot draw one (403)', (await st('POST', R, player.token, { points: square })) === 403);
  check('Roofs: 2 points refused (400)', (await st('POST', R, gm.token, { points: square.slice(0, 2) })) === 400);
  const roof = await must('POST', R, gm.token, { points: square });
  check('Roofs: GM draws one, corners kept in order', roof.points.length === 4 && roof.points[2].x === 200 && roof.points[2].y === 150, JSON.stringify(roof.points));
  const seen = await must('GET', R, player.token);
  check('Roofs: players read them (their weather is cut)', seen.some((r) => r.id === roof.id));
  check('Roofs: outsider cannot read (403)', (await st('GET', R, outsider.token)) === 403);
  check('Roofs: player cannot move one (403)', (await st('PUT', `${R}/${roof.id}`, player.token, { points: square })) === 403);
  const moved = await must('PUT', `${R}/${roof.id}`, gm.token, { points: [...square, { x: -50, y: 75 }] });
  check('Roofs: GM reshapes it', moved.points.length === 5);
  check('Roofs: player cannot delete (403)', (await st('DELETE', `${R}/${roof.id}`, player.token)) === 403);
  await must('DELETE', `${R}/${roof.id}`, gm.token);
  check('Roofs: GM deletes it', !(await must('GET', R, gm.token)).some((r) => r.id === roof.id));
  check('Roofs: unknown roof (404)', (await st('DELETE', `${R}/${roof.id}`, gm.token)) === 404);
}

// ---------- weather / day-night shared by the levels of a map ----------
{
  const made = await must('POST', '/map', gm.token, { name: 'SvTour ' + run, description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
  const mapOf = async () => (await must('GET', `/map/${camp.id}/all`, gm.token)).find((m) => m.id === made.id);
  for (const level of [1, 2]) await must('POST', `/map/stage/${made.id}`, gm.token, { name: 'N' + level, width: 0, height: 0, level });
  const levels = async () => (await mapOf()).stages.sort((a, b) => a.level - b.level);
  let [l0, l1, l2] = await levels();
  const tour = await mapOf();
  check('Sync: off by default', tour.syncWeather === false && tour.syncDayNight === false);
  check('Clouds: none by default, medium speed', l0.cloudDensity === 0 && l0.cloudSpeed === 0.5, JSON.stringify([l0.cloudDensity, l0.cloudSpeed]));
  await must('PUT', '/map/stage/save/config', gm.token, { ...l0, weatherType: 'rain_heavy', weatherIntensity: 0.9 });
  [l0, l1, l2] = await levels();
  check('Sync off: levels keep their own weather', l0.weatherType === 'rain_heavy' && l1.weatherType === 'none' && l2.weatherType === 'none');
  await must('PUT', '/map/stage/save/config', gm.token, { ...l1, weatherType: 'fog', weatherIntensity: 0.3, weatherWindAngle: 90 });
  const mapCfg = (extra) => ({ id: tour.id, name: tour.name, description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id }, ...extra });
  check('Sync: player cannot change it (403)', (await st('PUT', '/map/save/config', player.token, mapCfg({ syncWeather: true }))) === 403);
  await must('PUT', '/map/save/config', gm.token, mapCfg({ syncWeather: true, syncFromStageId: l1.id }));
  [l0, l1, l2] = await levels();
  check('Sync on: every level takes the reference level\'s weather', [l0, l1, l2].every((l) => l.weatherType === 'fog' && l.weatherIntensity === 0.3 && l.weatherWindAngle === 90), JSON.stringify([l0, l1, l2].map((l) => l.weatherType)));
  check('Sync on: day / night left alone', !l0.dayNightEnabled && !l1.dayNightEnabled);
  await must('PUT', '/map/stage/save/config', gm.token, { ...l2, weatherType: 'storm', weatherIntensity: 1 });
  [l0, l1, l2] = await levels();
  check('Sync: level config change applies to all levels', [l0, l1, l2].every((l) => l.weatherType === 'storm' && l.weatherIntensity === 1));
  await must('PUT', `/map/stage/${l0.id}/weather`, gm.token, { weatherType: 'snow', weatherIntensity: 0.4, windAngle: null });
  [l0, l1, l2] = await levels();
  check('Sync: weather route applies to all levels', [l0, l1, l2].every((l) => l.weatherType === 'snow' && l.weatherIntensity === 0.4));
  await must('PUT', '/map/stage/save/config', gm.token, { ...l1, cloudDensity: 2, cloudSpeed: 0.8 });
  [l0, l1, l2] = await levels();
  check('Clouds: level config clamps and syncs to all levels', [l0, l1, l2].every((l) => l.cloudDensity === 1 && Math.abs(l.cloudSpeed - 0.8) < 1e-6), JSON.stringify([l0, l1, l2].map((l) => [l.cloudDensity, l.cloudSpeed])));
  await must('PUT', `/map/stage/${l2.id}/weather`, gm.token, { weatherType: 'snow', weatherIntensity: 0.4, windAngle: null, cloudDensity: 0.4 });
  [l0, l1, l2] = await levels();
  check('Clouds: weather route sets density, keeps speed, on all levels', [l0, l1, l2].every((l) => Math.abs(l.cloudDensity - 0.4) < 1e-6 && Math.abs(l.cloudSpeed - 0.8) < 1e-6));
  await must('PUT', `/map/stage/${l2.id}/weather`, gm.token, { weatherType: 'snow', weatherIntensity: 0.4, windAngle: null });
  [l0] = await levels();
  check('Clouds: weather route without them keeps them', Math.abs(l0.cloudDensity - 0.4) < 1e-6);
  check('Clouds: player cannot change them (403)', (await st('PUT', `/map/stage/${l0.id}/weather`, player.token, { weatherType: 'snow', weatherIntensity: 0.4, cloudDensity: 0 })) === 403);
  await must('PUT', '/map/stage/save/config', gm.token, { ...l0, dayNightEnabled: true, timeOfDay: 21 });
  await must('PUT', '/map/save/config', gm.token, mapCfg({ syncWeather: true, syncDayNight: true }));
  [l0, l1, l2] = await levels();
  check('Day / night sync on: lowest level is the reference by default', [l0, l1, l2].every((l) => l.dayNightEnabled && l.timeOfDay === 21));
  await must('PUT', `/map/stage/${l2.id}/time`, gm.token, { timeOfDay: 6.5 });
  [l0, l1, l2] = await levels();
  check('Day / night sync: time route applies to all levels', [l0, l1, l2].every((l) => l.timeOfDay === 6.5));
  await must('PUT', '/map/save/config', gm.token, { id: tour.id, name: tour.name, description: '', gridSize: 50, showGrid: true, campaign: { id: camp.id } });
  const kept = await mapOf();
  check('Sync: a save without the flags keeps them', kept.syncWeather === true && kept.syncDayNight === true);
  await must('PUT', '/map/save/config', gm.token, mapCfg({ syncWeather: false, syncDayNight: false }));
  await must('PUT', `/map/stage/${l0.id}/weather`, gm.token, { weatherType: 'ash', weatherIntensity: 0.5, windAngle: null });
  await must('PUT', `/map/stage/${l0.id}/time`, gm.token, { timeOfDay: 12 });
  [l0, l1, l2] = await levels();
  check('Sync off again: levels independent', l0.weatherType === 'ash' && l1.weatherType === 'snow' && l0.timeOfDay === 12 && l1.timeOfDay === 6.5);
  await must('DELETE', `/map/${made.id}`, gm.token);
}

// ---------- campaign ambiance: catalogue key, own route (PUT campaign must not erase it) ----------
{
  const body = (ambianceKey) => ({ name: P('amb'), description: 'd', world: { id: world.id }, worldId: world.id, tags: '', gameSystemKey: 'simple-jdr', ...(ambianceKey === undefined ? {} : { ambianceKey }) });
  const made = await must('POST', '/campaign', gm.token, body('crypte'));
  const ambianceOf = async (id) => (await must('GET', `/campaign/${id}`, gm.token)).ambianceKey ?? null;
  check('Ambiance: chosen at creation, kept', (await ambianceOf(made.id)) === 'crypte');
  check('Ambiance: unknown key refused at creation (400)', (await st('POST', '/campaign', gm.token, body('nope'))) === 400);
  const none = await must('POST', '/campaign', gm.token, body(undefined));
  check("Ambiance: none at creation = null (the game system's)", (await ambianceOf(none.id)) === null);
  check('Ambiance: changed by its GM (own route)',
    (await st('PUT', `/campaign/${made.id}/ambiance`, gm.token, { ambianceKey: 'taverne' })) === 200 && (await ambianceOf(made.id)) === 'taverne');
  await must('PUT', '/campaign', gm.token, { id: made.id, worldId: world.id, name: P('amb2'), description: 'd', tags: '', isPublic: false });
  check('Ambiance: kept by a campaign edit (PUT campaign)', (await ambianceOf(made.id)) === 'taverne');
  check('Ambiance: unknown key refused (400), value kept',
    (await st('PUT', `/campaign/${made.id}/ambiance`, gm.token, { ambianceKey: 'nope' })) === 400 && (await ambianceOf(made.id)) === 'taverne');
  check('Ambiance: refused to someone who does not run the campaign (403)',
    (await st('PUT', `/campaign/${made.id}/ambiance`, outsider.token, { ambianceKey: 'cite' })) === 403);
  check("Ambiance: back to the game system's (null)",
    (await st('PUT', `/campaign/${made.id}/ambiance`, gm.token, { ambianceKey: null })) === 200 && (await ambianceOf(made.id)) === null);
  const en = await fetch(BASE + `/campaign/${made.id}/ambiance`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' }, body: JSON.stringify({ ambianceKey: 'nope' }) });
  check('Ambiance: error message translated for English', (await en.json()).message === 'Unknown ambience.');
  await must('DELETE', `/campaign/${made.id}`, gm.token);
  await must('DELETE', `/campaign/${none.id}`, gm.token);
}

// ---------- world list: lore and timeline counts, as each reader sees them ----------
{
  const cw = await must('POST', '/world', gm.token, { name: P('cw'), description: 'd', owner: { id: gm.user.id } });
  const cc = await must('POST', '/campaign', gm.token, { name: P('cc'), description: 'd', world: { id: cw.id }, worldId: cw.id, tags: '', gameSystemKey: 'simple-jdr' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: cc.id, idPlayer: player.user.id, role: 'Player' });
  const lore = (title, isPublic) => must('POST', `/world/${cw.id}/lore`, gm.token, { title, content: '', isPublic, tags: [], order: 0 });
  const evt = (title, isPublic) => must('POST', `/world/${cw.id}/timeline`, gm.token, { fictiveDate: 'An 1', sortOrder: 0, title, description: '', isPublic });
  await lore('Public', true); await lore('Secret', false); await lore('Autre', true);
  await evt('Public', true); await evt('Secret', false);
  const listed = async (who, kind) => (await must('GET', '/world/all', who.token))[kind].find((w) => w.id === cw.id);
  const own = await listed(gm, 'owned');
  check('World list: the owner counts every article and event', own?.loreCount === 3 && own?.eventCount === 2, JSON.stringify(own && { l: own.loreCount, e: own.eventCount }));
  const sharedCamp = (await must('GET', '/campaign/all', player.token)).shared.find((c) => c.id === cc.id);
  check('Campaign list: a shared table names its world owner (no email)', sharedCamp?.world?.owner?.pseudo === P('gm') && !('email' in (sharedCamp?.world?.owner ?? {})));
  const shared = await listed(player, 'shared');
  check('World list: a player counts the public ones only', shared?.loreCount === 2 && shared?.eventCount === 1, JSON.stringify(shared && { l: shared.loreCount, e: shared.eventCount }));
  const empty = (await must('GET', '/world/all', admin.token)).owned.find((w) => w.id === fWorld.id);
  check('World list: a world without lore counts 0', empty?.loreCount === 0 && empty?.eventCount === 0);
  await must('DELETE', `/world/${cw.id}`, gm.token);
}

// ---------- generic game system: campaign settings, sheet, initiative ----------
{
  const gw = await must('POST', '/world', gm.token, { name: 'SVGW', description: 'd', owner: { id: gm.user.id } });
  const gc = await must('POST', '/campaign', gm.token, { name: 'SVGC', description: 'd', world: { id: gw.id }, worldId: gw.id, tags: '', gameSystemKey: 'generic' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: gc.id, idPlayer: player.user.id, role: 'Player' });
  const def = JSON.parse((await must('GET', `/campaign/${gc.id}`, gm.token)).gameSystemConfig ?? 'null');
  check('Generic: a new campaign gets the default settings',
    def?.rollMode === 'add' && def.dieSides === 20 && def.groups.length === 2 && def.initiative.statId === 'agilite', JSON.stringify(def)?.slice(0, 160));
  check('Generic: starting names in French by default', def?.groups[0].name === 'Caractéristiques' && def.groups[0].stats[0].name === 'Force' && def.defense.name === 'Défense');
  const gcEnRes = await fetch(BASE + '/campaign', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en' },
    body: JSON.stringify({ name: 'SVGC-en', description: 'd', world: { id: gw.id }, worldId: gw.id, tags: '', gameSystemKey: 'generic' }) });
  const gcEn = await gcEnRes.json();
  const defEn = JSON.parse((await must('GET', `/campaign/${gcEn.id}`, gm.token)).gameSystemConfig ?? 'null');
  check('Generic: starting names in the GM\'s language (Accept-Language: en), same ids',
    defEn?.groups[0].name === 'Attributes' && defEn.groups[0].stats[0].name === 'Strength' && defEn.groups[0].stats[0].id === 'force'
    && defEn.groups[1].name === 'Skills' && defEn.defense.name === 'Defense', JSON.stringify(defEn)?.slice(0, 200));
  const cfg = {
    rollMode: 'under', dieSides: 100,
    groups: [{ id: 'g1', name: ' Attributs ', stats: [{ id: 'vig', name: 'Vigueur', default: 40 }, { id: 'ref', name: 'Réflexes', default: 50 }] }],
    gauges: [{ id: 'san', name: 'Santé mentale', color: '#AA00FF', max: 60 }],
    defense: { enabled: false, name: '' },
    initiative: { dieSides: 10, statId: 'ref' },
  };
  const cfgUrl = `/campaign/${gc.id}/system-config`;
  check('Generic: settings refused to a player (403)', (await st('PUT', cfgUrl, player.token, cfg)) === 403);
  check('Generic: unsupported die refused (400)', (await st('PUT', cfgUrl, gm.token, { ...cfg, dieSides: 7 })) === 400);
  check('Generic: duplicate id refused (400)', (await st('PUT', cfgUrl, gm.token, { ...cfg, gauges: [{ ...cfg.gauges[0], id: 'vig' }] })) === 400);
  check('Generic: more than 4 gauges refused (400)',
    (await st('PUT', cfgUrl, gm.token, { ...cfg, gauges: [1, 2, 3, 4, 5].map((n) => ({ ...cfg.gauges[0], id: `j${n}` })) })) === 400);
  check('Generic: a stat without name refused (400)',
    (await st('PUT', cfgUrl, gm.token, { ...cfg, groups: [{ id: 'g1', name: 'A', stats: [{ id: 's1', name: ' ', default: 0 }] }] })) === 400);
  const saved = await http('PUT', cfgUrl, gm.token, { ...cfg, extra: 'dropped' });
  check('Generic: settings saved and cleaned (trimmed name, lower-case colour, one die under the value, unknown keys dropped)',
    saved.status === 200 && saved.data.groups[0].name === 'Attributs' && saved.data.gauges[0].color === '#aa00ff'
    && saved.data.dieCount === 1 && !('extra' in saved.data), JSON.stringify(saved.data)?.slice(0, 200));
  check('Generic: a group without modifier gets "value"', saved.data.groups[0].modifier === 'value');
  check('Generic: unknown modifier refused (400)',
    (await st('PUT', cfgUrl, gm.token, { ...cfg, groups: [{ ...cfg.groups[0], modifier: 'triple' }] })) === 400);
  check('Generic: settings read back with the campaign',
    JSON.parse((await must('GET', `/campaign/${gc.id}`, player.token)).gameSystemConfig).initiative.dieSides === 10);
  check('Generic: settings of a campaign on another system refused (400)', (await st('PUT', `/campaign/${camp.id}/system-config`, gm.token, cfg)) === 400);

  const hero = (await must('POST', '/character', gm.token, { name: 'SvGenHero', type: { id: typeId }, campaign: { id: gc.id }, owner: { id: player.user.id } })).dto;
  const sheet = async (patch) => JSON.parse((await must('PUT', `/character/${hero.id}/sheet`, gm.token, patch)).sheetData);
  let j = await sheet({ values: { ref: 55 }, pvMax: 12, pvCurrent: 99, gauges: { san: { current: 70, max: 60 } }, extras: [{ id: 'x1', name: 'Crochetage', value: 3 }] });
  check('Generic sheet: HP and gauges clamped, values and own lines kept',
    j.pvCurrent === 12 && j.gauges.san.current === 60 && j.values.ref === 55 && j.extras[0].name === 'Crochetage', JSON.stringify(j).slice(0, 200));
  j = await sheet({ values: { vig: 45 } });
  check('Generic sheet: values merge key by key', j.values.ref === 55 && j.values.vig === 45 && j.extras.length === 1);
  check('Generic sheet: invalid ability roll refused (400)',
    (await st('PUT', `/character/${hero.id}/sheet`, gm.token, { abilities: [{ id: 'a1', name: 'Feu', description: '', roll: '2d6+x' }] })) === 400);
  j = await sheet({ abilities: [{ id: 'a1', name: 'Feu', description: 'Brûle', roll: '3D6 + 1' }] });
  check('Generic sheet: ability roll cleaned', j.abilities[0].roll === '3d6+1' && j.abilities[0].description === 'Brûle');
  j = await sheet({ extras: [{ id: 'x1', name: 'Crochetage', value: 3, groupId: 'g1' }, { id: 'x2', name: 'Pêche', value: 1, groupId: 'Not An Id!' }] });
  check('Generic sheet: an own line keeps its group, a bad group id is dropped',
    j.extras[0].groupId === 'g1' && j.extras[1].groupId === null, JSON.stringify(j.extras));

  // Initiative: the GM's die (d10) + the GM's stat (Réflexes 55).
  await must('POST', '/map', gm.token, { name: 'SVGM', description: 'd', gridSize: 50, showGrid: true, campaign: { id: gc.id } });
  const gStage = (await must('GET', `/map/${gc.id}/all`, gm.token))[0].stages[0].id;
  await must('POST', `/token/${hero.id}/${gStage}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  const tok = (await must('GET', `/token/all/stage/${gStage}`, gm.token)).find((t) => t.character?.id === hero.id);
  const GCB = `/campaign/${gc.id}/combat`;
  const fight = await must('POST', GCB, gm.token, {});
  const joined = await must('POST', `${GCB}/${fight.id}/join`, gm.token, { tokenId: tok.id, initiative: 1 });
  check('Generic: initiative = the chosen die + the chosen stat',
    joined.roll.die === 10 && joined.roll.bonus === 55 && joined.roll.roll >= 1 && joined.roll.roll <= 10, JSON.stringify(joined.roll));
  const gp = joined.session.participants.find((p) => p.characterId === hero.id);
  check('Generic: HP mirror read from the sheet', gp?.currentHp === 12 && gp?.maxHp === 12, `${gp?.currentHp}/${gp?.maxHp}`);
  await must('DELETE', `${GCB}/${fight.id}`, gm.token);

  // 5E-style modifier on the group: Réflexes 55 -> (55 - 10) / 2 rounded down = +22.
  const dnd = await http('PUT', cfgUrl, gm.token, { ...cfg, rollMode: 'add', dieSides: 20, groups: [{ ...cfg.groups[0], modifier: 'dnd' }] });
  check('Generic: modifier saved with its group', dnd.status === 200 && dnd.data.groups[0].modifier === 'dnd', JSON.stringify(dnd.data?.groups));
  const fight2 = await must('POST', GCB, gm.token, {});
  const joined2 = await must('POST', `${GCB}/${fight2.id}/join`, gm.token, { tokenId: tok.id, initiative: 1 });
  check('Generic: initiative bonus turned by the group\'s modifier', joined2.roll.bonus === 22, JSON.stringify(joined2.roll));
  await must('DELETE', `${GCB}/${fight2.id}`, gm.token);

  // Maxima from a formula: HP = 10 + Vigueur (45) x 0.5 = 32, Santé mentale = 5 + Réflexes (55) = 60.
  const dndCfg = { ...cfg, rollMode: 'add', dieSides: 20, groups: [{ ...cfg.groups[0], modifier: 'dnd' }] };
  check('Generic: a factor out of bounds refused (400)',
    (await st('PUT', cfgUrl, gm.token, { ...dndCfg, hp: { base: 10, statId: 'vig', factor: 500 } })) === 400);
  const fcfg = await http('PUT', cfgUrl, gm.token, {
    ...dndCfg, hp: { base: 10, statId: 'vig', factor: 0.5 },
    gauges: [{ ...cfg.gauges[0], max: 5, statId: 'ref', factor: 1 }],
  });
  check('Generic: HP and gauge formulas saved', fcfg.status === 200 && fcfg.data.hp.statId === 'vig' && fcfg.data.hp.factor === 0.5
    && fcfg.data.gauges[0].statId === 'ref', JSON.stringify(fcfg.data?.hp));
  j = await sheet({ pvCurrent: 99 });
  check('Generic sheet: maxima follow the formula (HP 32, gauge 60)', j.pvMax === 32 && j.pvCurrent === 32 && j.gauges.san.max === 60,
    `${j.pvCurrent}/${j.pvMax} san ${JSON.stringify(j.gauges.san)}`);
  j = await sheet({ pvBonus: 3, values: { vig: 50 } });
  check('Generic sheet: the character\'s adjustment and a new stat value move the maximum (10 + 25 + 3)', j.pvMax === 38 && j.pvBonus === 3, String(j.pvMax));

  // The GM changes the formula afterwards: the combat reads the maximum with the settings (10 + 50 + 3).
  await must('PUT', cfgUrl, gm.token, { ...fcfg.data, hp: { base: 10, statId: 'vig', factor: 1 } });
  const fight3 = await must('POST', GCB, gm.token, {});
  const joined3 = await must('POST', `${GCB}/${fight3.id}/join`, gm.token, { tokenId: tok.id, initiative: 1 });
  const p3 = joined3.session.participants.find((p) => p.characterId === hero.id);
  check('Generic: the combat reads HP with the current formula', p3?.maxHp === 63, `${p3?.currentHp}/${p3?.maxHp}`);
  const hit = await must('POST', `${GCB}/${fight3.id}/hp`, gm.token, { participantIds: [p3.id], amount: 5, kind: 'damage' });
  const p3b = (hit.participants ?? hit.session?.participants ?? []).find((p) => p.characterId === hero.id);
  check('Generic: damage written to the sheet with the formula\'s maximum', p3b?.maxHp === 63 && p3b?.currentHp === 27, JSON.stringify(p3b && { c: p3b.currentHp, m: p3b.maxHp }));
  await must('DELETE', `${GCB}/${fight3.id}`, gm.token);
  await must('DELETE', `/world/${gw.id}`, gm.token);
}

// ---------- 5E (SRD 5.2.1): derived values, damage rules ----------
{
  const w5 = await must('POST', '/world', gm.token, { name: 'SV5W', description: 'd', owner: { id: gm.user.id } });
  const c5 = await must('POST', '/campaign', gm.token, { name: 'SV5C', description: 'd', world: { id: w5.id }, worldId: w5.id, tags: '', gameSystemKey: 'srd5e' });
  const pc = (await must('POST', '/character', gm.token, { name: 'Sv5Hero', type: { id: typeId }, campaign: { id: c5.id } })).dto;
  const sheet5 = async (patch) => JSON.parse((await must('PUT', `/character/${pc.id}/sheet`, gm.token, patch)).sheetData);
  let s5 = await sheet5({});
  check('5E: a new sheet = level 1 Fighter, full HP (10 + Con 0), AC 10, Proficiency +2',
    s5.level === 1 && s5.classKey === 'fighter' && s5.pvMax === 10 && s5.pvCurrent === 10 && s5.ac === 10 && s5.proficiencyBonus === 2, JSON.stringify(s5).slice(0, 220));
  s5 = await sheet5({ level: 5, abilities: { con: 14, dex: 15 } });
  check('5E: level 5, Con 14: HP = 10 + 2 + 4 × (6 + 2) = 44, Proficiency +3, AC 12, initiative +2',
    s5.pvMax === 44 && s5.proficiencyBonus === 3 && s5.ac === 12 && s5.initiative === 2 && s5.abilities.str === 10, `${s5.pvMax} ${s5.proficiencyBonus} ${s5.ac}`);
  s5 = await sheet5({ hpMethod: 'rolled', hpRolls: [1, 10, 99, 4] });
  check('5E: rolled HP, each roll kept within the die (1, 10, 10, 4) + Con', s5.pvMax === 12 + 3 + 12 + 12 + 6 && s5.hpRolls[2] === 10, String(s5.pvMax));
  s5 = await sheet5({ classKey: 'barbarian', speciesKey: 'dwarf', hpMethod: 'fixed', shield: true });
  check('5E: Barbarian dwarf: d12 (12 + 2 + 4 × 9 = 50) + Dwarven Toughness 5, Unarmored Defense 10 + 2 + 2 + Shield',
    s5.pvMax === 55 && s5.ac === 16, `${s5.pvMax} ${s5.ac}`);
  s5 = await sheet5({ classKey: 'monk', abilities: { wis: 16 } });
  check('5E: Monk with a Shield: no Unarmored Defense, no Shield training (10 + Dex)', s5.ac === 12 && s5.shield === true, `${s5.ac} ${s5.shield}`);
  s5 = await sheet5({ shield: false });
  check('5E: Monk Unarmored Defense 10 + Dex + Wis without Shield', s5.ac === 15, `${s5.ac}`);
  s5 = await sheet5({ exhaustion: 2, level: 25, abilities: { str: 40 } });
  // Monk 20: Body and Mind, Dex 15 → 19 (+4) for the derived numbers; the stored score stays.
  check('5E: Exhaustion takes 2 per level off the initiative; level and scores bounded', s5.initiative === 0 && s5.level === 20 && s5.abilities.str === 30 && s5.abilities.dex === 15, `${s5.initiative} ${s5.level}`);
  s5 = await sheet5({ level: 5, exhaustion: 0, skills: { stealth: 2, nope: 1 }, saveProfs: ['wis', 'xyz'], attacks: [{ name: 'Épée longue', ability: 'str', damage: '1d8' }, { name: ' ' }] });
  check('5E: skills, extra saves and attacks cleaned', s5.skills.stealth === 2 && !('nope' in s5.skills) && s5.saveProfs.length === 1
    && s5.attacks.length === 1 && s5.attacks[0].proficient === true && !!s5.attacks[0].id, JSON.stringify({ k: s5.skills, sv: s5.saveProfs, a: s5.attacks }));

  // Armor and Shield (Equipment, "Armor"), weapons and Weapon Mastery.
  s5 = await sheet5({ classKey: 'fighter', abilities: { dex: 15, str: 10 }, armorKey: 'chainMail', shield: true });
  check('5E armor: Fighter in Chain Mail (16) + Shield = 18', s5.ac === 18 && s5.armorKey === 'chainMail', `${s5.ac}`);
  s5 = await sheet5({ armorKey: 'halfPlate', abilities: { dex: 18 } });
  check('5E armor: Half Plate 15 + Dex (max 2) + Shield = 19', s5.ac === 19, `${s5.ac}`);
  s5 = await sheet5({ armorKey: 'leather', acBonus: 1 });
  check('5E armor: Leather 11 + Dex 4 + Shield + bonus 1 = 18', s5.ac === 18, `${s5.ac}`);
  s5 = await sheet5({ armorKey: 'nope', acBonus: 0, classKey: 'wizard', abilities: { dex: 15 } });
  check('5E armor: unknown armor dropped; a Wizard gets no +2 from a Shield (no training): 10 + 2', s5.armorKey === null && s5.ac === 12, `${s5.armorKey} ${s5.ac}`);
  s5 = await sheet5({ classKey: 'fighter', weapons: [{ key: 'longsword', magic: 5 }, { key: 'nope' }, { id: 'w2', key: 'dagger' }] });
  check('5E weapons: known weapons kept, magic bonus bounded to +3, an id each',
    s5.weapons.length === 2 && s5.weapons[0].magic === 3 && !!s5.weapons[0].id && s5.weapons[1].id === 'w2', JSON.stringify(s5.weapons));
  s5 = await sheet5({ masteries: ['longsword', 'longbow', 'nope', 'dagger', 'pike', 'maul'] });
  check('5E Weapon Mastery: a level 5 Fighter keeps 4 kinds', s5.masteries.join() === 'longsword,longbow,dagger,pike', s5.masteries.join());
  s5 = await sheet5({ classKey: 'barbarian', masteries: ['longbow', 'greataxe', 'handaxe', 'javelin'] });
  check('5E Weapon Mastery: Barbarian = Melee weapons only, 3 at level 5', s5.masteries.join() === 'greataxe,handaxe,javelin', s5.masteries.join());
  s5 = await sheet5({ classKey: 'rogue', masteries: ['longsword', 'rapier', 'shortbow'] });
  check('5E Weapon Mastery: Rogue = proficient weapons (Finesse or Light Martial), 2', s5.masteries.join() === 'rapier,shortbow', s5.masteries.join());
  s5 = await sheet5({ classKey: 'wizard', masteries: ['dagger'] });
  check('5E Weapon Mastery: a Wizard has none', s5.masteries.length === 0, s5.masteries.join());

  // Lot 7c: features and feats that change a stored number; the new fields kept and cleaned.
  s5 = await sheet5({ classKey: 'sorcerer', level: 3, speciesKey: 'human', abilities: { con: 10, dex: 14, cha: 16 }, armorKey: null, shield: false, acBonus: 0 });
  check('5E 7c: Draconic Resilience (Sorcerer 3): HP 6 + 2 × 4 + 3 = 17, AC 10 + Dex + Cha = 15', s5.pvMax === 17 && s5.ac === 15 && s5.subclass === true, `${s5.pvMax} ${s5.ac}`);
  s5 = await sheet5({ subclass: false });
  check('5E 7c: another subclass: no Draconic Resilience (HP 14, AC 12)', s5.pvMax === 14 && s5.ac === 12 && s5.subclass === false, `${s5.pvMax} ${s5.ac}`);
  s5 = await sheet5({ subclass: true, classKey: 'fighter', level: 5, armorKey: 'chainMail', feats: [{ key: 'defense', source: 'class', level: 1 }, { key: 'nope' }] });
  check('5E 7c: Defense feat: Chain Mail 16 + 1 = 17; unknown feats dropped', s5.ac === 17 && s5.feats.length === 1 && !!s5.feats[0].id && s5.feats[0].source === 'class', `${s5.ac} ${JSON.stringify(s5.feats)}`);
  s5 = await sheet5({ backgroundKey: 'criminal', exhaustion: 0, initiativeBonus: 0 });
  check('5E 7c: Alert (the Criminal\'s feat): initiative Dex +2 + Proficiency +3 = 5', s5.initiative === 5, `${s5.initiative}`);
  s5 = await sheet5({ backgroundKey: 'soldier', classKey: 'barbarian', level: 20, armorKey: null, feats: [], abilities: { con: 14, dex: 14 } });
  check('5E 7c: Primal Champion (Barbarian 20): Con 14 → 18 for HP (12 + 4 + 19 × 11 = 225) and AC (10 + 2 + 4); stored Con stays 14',
    s5.pvMax === 225 && s5.ac === 16 && s5.abilities.con === 14, `${s5.pvMax} ${s5.ac} ${s5.abilities.con}`);
  s5 = await sheet5({
    level: 5, raging: true, created: true, speciesKey: 'elf', speciesOption: 'drow', size: 'small',
    choices: { ['a'.repeat(70)]: ['x'], ok: ['x'.repeat(50), 'y'] }, featureUses: { 'barbarian.rage': 2, z: 0, w: -3 },
    weapons: [{ key: 'handaxe', qty: 4 }, { key: 'javelin', qty: 500 }],
  });
  check('5E 7c: choices, uses, species option, size, Rage, quantities cleaned',
    Object.keys(s5.choices).join() === 'ok' && s5.choices.ok.join() === 'y' && JSON.stringify(s5.featureUses) === '{"barbarian.rage":2}'
    && s5.speciesOption === 'drow' && s5.size === 'medium' && s5.raging === true && s5.created === true
    && s5.weapons[0].qty === 4 && s5.weapons[1].qty === 99, JSON.stringify({ c: s5.choices, u: s5.featureUses, o: s5.speciesOption, z: s5.size, r: s5.raging, w: s5.weapons }));
  s5 = await sheet5({ classKey: 'wizard', speciesKey: 'tiefling', speciesOption: 'drow', size: 'small' });
  check('5E 7c: Rage only for a Barbarian; an option of another species dropped; a Tiefling may be Small',
    s5.raging === false && s5.speciesOption === null && s5.size === 'small', `${s5.raging} ${s5.speciesOption} ${s5.size}`);
  s5 = await sheet5({ classKey: 'cleric', choices: { 'cleric.divineOrder': ['protector'] }, armorKey: 'plate' });
  check('5E 7c: Protector (Divine Order) = Heavy armor training: Plate 18 without Disadvantage', s5.ac === 18, `${s5.ac}`);
  // Lot 7d: spells kept from the class's lists, as many as the class table allows; Wizard's spellbook; Concentration.
  s5 = await sheet5({ classKey: 'cleric', level: 3, choices: {}, cantrips: ['sacredFlame', 'guidance', 'fireBolt', 'acidArrow', 'light', 'thaumaturgy', 'nope'],
    prepared: ['bless', 'cureWounds', 'spiritualWeapon', 'fireball', 'magicMissile', 'aid', 'shieldOfFaith', 'guidingBolt', 'healingWord'] });
  check('5E 7d: Cleric 3: 3 Cleric cantrips (not Fire Bolt, not a level 2 spell); 6 prepared of level ≤ 2 from the Cleric list',
    s5.cantrips.join() === 'sacredFlame,guidance,light' && s5.prepared.join() === 'bless,cureWounds,spiritualWeapon,aid,shieldOfFaith,guidingBolt',
    JSON.stringify({ c: s5.cantrips, p: s5.prepared }));
  s5 = await sheet5({ choices: { 'cleric.divineOrder': ['thaumaturge'] }, cantrips: ['sacredFlame', 'guidance', 'light', 'thaumaturgy', 'mending'] });
  check('5E 7d: Thaumaturge = one more cantrip (4)', s5.cantrips.join() === 'sacredFlame,guidance,light,thaumaturgy', s5.cantrips.join());
  s5 = await sheet5({ classKey: 'bard', level: 10, choices: {}, cantrips: ['viciousMockery', 'fireBolt'], prepared: ['fireball', 'cureWounds', 'wish'] });
  check('5E 7d: Bard 10 (Magical Secrets): a Wizard spell prepared; cantrips stay Bard; no level 9 spell at level 10',
    s5.prepared.join() === 'fireball,cureWounds' && s5.cantrips.join() === 'viciousMockery', JSON.stringify({ c: s5.cantrips, p: s5.prepared }));
  s5 = await sheet5({ classKey: 'wizard', level: 1, cantrips: [], spellbook: ['magicMissile', 'shield', 'cureWounds', 'fireball', 'magicMissile'], prepared: ['magicMissile', 'sleep'] });
  check('5E 7d: Wizard: spellbook of Wizard spells of a level with slots; prepared from the book only',
    s5.spellbook.join() === 'magicMissile,shield' && s5.prepared.join() === 'magicMissile', JSON.stringify({ b: s5.spellbook, p: s5.prepared }));
  s5 = await sheet5({ classKey: 'fighter', level: 5, spellbook: ['shield'], prepared: ['shield'], concentration: { key: 'nope', level: 1 }, concentrationDc: 12 });
  check('5E 7d: a Fighter keeps no spells; an unknown Concentration spell dropped',
    s5.spellbook.length === 0 && s5.prepared.length === 0 && s5.concentration === null && s5.concentrationDc === 0, JSON.stringify({ b: s5.spellbook, c: s5.concentration }));

  // Back to the Wizard the combat below uses (Dex 15: initiative +2).
  await sheet5({ classKey: 'wizard', speciesKey: 'dwarf', choices: {}, featureUses: {}, weapons: [], abilities: { dex: 15 }, armorKey: null });

  // Combat damage: Temporary HP first, a Death Saving Throw failure at 0 HP, healing resets them.
  // A Wizard in Plate Armor (no training): Disadvantage on the initiative the server rolls.
  await sheet5({ armorKey: 'plate', shield: false });
  await sheet5({ pvCurrent: 10, hpTemp: 5, deathFailures: 2, concentration: { key: 'blur', level: 2 } });
  await must('POST', '/map', gm.token, { name: 'SV5M', description: 'd', gridSize: 50, showGrid: true, campaign: { id: c5.id } });
  const stage5 = (await must('GET', `/map/${c5.id}/all`, gm.token))[0].stages[0].id;
  await must('POST', `/token/${pc.id}/${stage5}`, gm.token, { positionX: 0, positionY: 0, rotation: 0 });
  const tok5 = (await must('GET', `/token/all/stage/${stage5}`, gm.token)).find((t) => t.character?.id === pc.id);
  const CB5 = `/campaign/${c5.id}/combat`;
  const fight5 = await must('POST', CB5, gm.token, {});
  const join5 = await must('POST', `${CB5}/${fight5.id}/join`, gm.token, { tokenId: tok5.id, initiative: 1 });
  check('5E: initiative die d20 + the sheet\'s initiative (Dex +2)', join5.roll.die === 20 && join5.roll.bonus === 2, JSON.stringify(join5.roll));
  check('5E: armor without training = initiative with Disadvantage (two d20, the lower kept)',
    join5.roll.edge === -1 && typeof join5.roll.dropped === 'number' && join5.roll.roll <= join5.roll.dropped, JSON.stringify(join5.roll));
  // Feral Instinct (Barbarian 7): Advantage on the initiative the server rolls.
  const pc7 = (await must('POST', '/character', gm.token, { name: 'Sv5Barb', type: { id: typeId }, campaign: { id: c5.id } })).dto;
  await must('PUT', `/character/${pc7.id}/sheet`, gm.token, { classKey: 'barbarian', level: 7 });
  await must('POST', `/token/${pc7.id}/${stage5}`, gm.token, { positionX: 100, positionY: 0, rotation: 0 });
  const tok7 = (await must('GET', `/token/all/stage/${stage5}`, gm.token)).find((t) => t.character?.id === pc7.id);
  const join7 = await must('POST', `${CB5}/${fight5.id}/join`, gm.token, { tokenId: tok7.id, initiative: 1 });
  check('5E 7c: Feral Instinct = initiative with Advantage (two d20, the higher kept)',
    join7.roll.edge === 1 && typeof join7.roll.dropped === 'number' && join7.roll.roll >= join7.roll.dropped, JSON.stringify(join7.roll));
  const p5 = join5.session.participants.find((p) => p.characterId === pc.id);
  const read5 = async () => JSON.parse((await must('GET', `/character/${pc.id}?campaignId=${c5.id}`, gm.token)).sheetData ?? '{}');
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [p5.id], amount: 8, kind: 'damage' });
  let r5 = await read5();
  check('5E combat: 8 damage = 5 Temporary HP then 3 HP', r5.hpTemp === 0 && r5.pvCurrent === 7, `${r5.hpTemp} ${r5.pvCurrent}`);
  check('5E 7d combat: damage while concentrating = Constitution save DC 10 asked', r5.concentration?.key === 'blur' && r5.concentrationDc === 10, JSON.stringify({ c: r5.concentration, dc: r5.concentrationDc }));
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [p5.id], amount: 7, kind: 'damage' });
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [p5.id], amount: 2, kind: 'damage' });
  r5 = await read5();
  check('5E combat: damage at 0 HP = one Death Saving Throw failure', r5.pvCurrent === 0 && r5.deathFailures === 1, `${r5.pvCurrent} ${r5.deathFailures}`);
  check('5E 7d combat: Concentration lost at 0 HP', r5.concentration === null && r5.concentrationDc === 0, JSON.stringify({ c: r5.concentration, dc: r5.concentrationDc }));
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [p5.id], amount: 3, kind: 'heal' });
  r5 = await read5();
  check('5E combat: healing resets the Death Saving Throws', r5.pvCurrent === 3 && r5.deathFailures === 0 && r5.deathSuccesses === 0, `${r5.pvCurrent} ${r5.deathFailures}`);
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [p5.id], amount: 3 + r5.pvMax, kind: 'damage' });
  r5 = await read5();
  check('5E combat: damage left after 0 HP of at least the maximum kills (3 failures)', r5.pvCurrent === 0 && r5.deathFailures === 3, `${r5.deathFailures}`);
  // Lot 7e: an SRD creature takes its numbers from its stat block; HP rolled for each new token; no Death Saving Throws.
  const gob = (await must('POST', '/character', gm.token, { name: 'Sv5Gob', type: { id: typeId }, campaign: { id: c5.id } })).dto;
  const gobSheet = async (patch) => JSON.parse((await must('PUT', `/character/${gob.id}/sheet`, gm.token, patch)).sheetData);
  let g5 = await gobSheet({ monster: 'goblinWarrior' });
  check('5E 7e: Goblin Warrior: AC 15, HP 10 (average), initiative +2, PB +2', g5.monster === 'goblinWarrior' && g5.ac === 15 && g5.pvMax === 10
    && g5.pvCurrent === 10 && g5.initiative === 2 && g5.proficiencyBonus === 2, JSON.stringify({ ac: g5.ac, hp: g5.pvMax, i: g5.initiative }));
  g5 = await gobSheet({ hpRolled: 999, pvCurrent: 999 });
  check('5E 7e: rolled HP kept within the dice (3d6: 18 at most)', g5.pvMax === 18 && g5.pvCurrent === 18, `${g5.pvMax} ${g5.pvCurrent}`);
  g5 = await gobSheet({ monster: 'nope' });
  check('5E 7e: an unknown creature dropped (back to a character sheet)', g5.monster === null && g5.hpRolled === 0, JSON.stringify({ m: g5.monster }));
  await gobSheet({ monster: 'goblinWarrior', rollHp: true, hpRolled: 0, pvCurrent: 10 });
  await must('PUT', '/character', gm.token, { ...gob, type: { id: typeId }, tokensShareSheet: false });
  await must('POST', `/token/${gob.id}/${stage5}`, gm.token, { positionX: 200, positionY: 0, rotation: 0 });
  await must('POST', `/token/${gob.id}/${stage5}`, gm.token, { positionX: 300, positionY: 0, rotation: 0 });
  const gobTokens = (await must('GET', `/token/all/stage/${stage5}`, gm.token)).filter((t) => t.character?.id === gob.id);
  const gs = gobTokens.map((t) => JSON.parse(t.sheetData ?? '{}'));
  check('5E 7e: each new token rolls its HP (3d6: 3 to 18), current = maximum',
    gs.length === 2 && gs.every((x) => x.hpRolled >= 3 && x.hpRolled <= 18 && x.pvMax === x.hpRolled && x.pvCurrent === x.pvMax), JSON.stringify(gs.map((x) => [x.hpRolled, x.pvMax, x.pvCurrent])));
  const joinG = await must('POST', `${CB5}/${fight5.id}/join`, gm.token, { tokenId: gobTokens[0].id, initiative: 1 });
  check('5E 7e: the combat rolls the creature\'s initiative (+2)', joinG.roll.bonus === 2, JSON.stringify(joinG.roll));
  const pG = joinG.session.participants.find((p) => p.tokenId === gobTokens[0].id);
  await must('POST', `${CB5}/${fight5.id}/hp`, gm.token, { participantIds: [pG.id], amount: 99, kind: 'damage' });
  const gAfter = JSON.parse((await must('GET', `/token/all/stage/${stage5}`, gm.token)).find((t) => t.id === gobTokens[0].id).sheetData);
  check('5E 7e: a creature at 0 HP gets no Death Saving Throw failures', gAfter.pvCurrent === 0 && gAfter.deathFailures === 0, `${gAfter.pvCurrent} ${gAfter.deathFailures}`);
  await must('DELETE', `${CB5}/${fight5.id}`, gm.token);
  await must('DELETE', `/world/${w5.id}`, gm.token);
}

// ---------- an English reader gets the same data as a French one ----------
// The filter that translates "message" used to fail (500) on bodies that carry a graph with loops (campaign / world).
{
  const read = async (path, token, lang) => {
    const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${token}`, 'Accept-Language': lang } });
    return { status: res.status, text: await res.text() };
  };
  const w = await must('POST', '/world', gm.token, { name: `sv-en-${run}`, description: 'd', owner: { id: gm.user.id } });
  const c = await must('POST', '/campaign', gm.token, { name: `sv-en-${run}`, description: 'd', world: { id: w.id }, worldId: w.id, tags: '', gameSystemKey: 'simple-jdr' });
  await must('POST', '/campaign/player', gm.token, { idCampaign: c.id, idPlayer: player2.user.id, role: 'Player' });
  for (const [who, token] of [['GM', gm.token], ['player', player2.token]]) {
    for (const path of ['/campaign/all', '/world/all']) {
      const fr = await read(path, token, 'fr-FR');
      const en = await read(path, token, 'en-US');
      check(`English: ${path} (${who}): same answer as in French`, fr.status === 200 && en.status === 200 && en.text === fr.text, `${fr.status} ${en.status}`);
    }
  }
  const hero = (await must('POST', '/character', gm.token, { name: 'SvEn', type: { id: typeId }, campaign: { id: c.id } })).dto;
  const said = await fetch(BASE + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gm.token}`, 'Accept-Language': 'en-US' },
    body: JSON.stringify({ campaignId: c.id, content: 'hello', authorId: hero.id }) });
  const saidBody = await said.json();
  check('English: a chat message as a character is sent', said.status === 200 && saidBody.dto?.author?.name === 'SvEn', `${said.status}`);
  await must('DELETE', `/world/${w.id}`, gm.token);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
