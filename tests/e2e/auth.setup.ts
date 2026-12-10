// Creates the three test accounts (or reuses them) and saves one signed-in
// browser session per account, so the specs never go through the login form
// (the API allows 5 logins per minute per IP).
import { test as setup } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Api } from './fixtures/api';
import { API, FRONT, PASSWORD, PSEUDOS, accountsFile, authFile, type Role } from './fixtures/env';
import type { Account } from './fixtures/data';

const ROLE_IDS = {
  Admin: '22222222-2222-2222-2222-222222222222',
  Player: '33333333-3333-3333-3333-333333333333',
};

/** Sessions of a previous run, if they still work on this backend (saves the logins). */
async function previousSessions(): Promise<boolean> {
  if (!existsSync(accountsFile) || !(Object.keys(PSEUDOS) as Role[]).every((r) => existsSync(authFile(r)))) return false;
  const saved = JSON.parse(readFileSync(accountsFile, 'utf-8')) as { api: string; front: string; accounts: Record<Role, Account> };
  if (saved.api !== API || saved.front !== FRONT) return false;
  for (const role of Object.keys(PSEUDOS) as Role[]) {
    const me = await new Api(saved.accounts[role].token).call<{ id?: string }>('GET', '/user/profile');
    if (me.status !== 200 || me.data?.id !== saved.accounts[role].id) return false;
  }
  return true;
}

setup('test accounts and sessions', async () => {
  if (await previousSessions()) return;

  // Empty database: the first account becomes SuperAdmin. Otherwise 403, and the
  // existing `admin` (integration tests, same password) is used.
  const boot = await new Api().call('POST', '/auth/bootstrap', {
    token: 'bootstrap', pseudo: PSEUDOS.admin, password: PASSWORD, firstName: 'A', lastName: 'A',
  });
  if (boot.status !== 200 && boot.status !== 403) throw new Error(`bootstrap -> ${boot.status} ${JSON.stringify(boot.data)}`);

  const admin = await Api.login(PSEUDOS.admin, PASSWORD);
  const adminApi = new Api(admin.token);
  for (const [role, roleName] of [['gm', 'Admin'], ['player', 'Player']] as const) {
    const pseudo = PSEUDOS[role];
    const r = await adminApi.call('POST', '/auth/register', {
      pseudo, password: PASSWORD, email: `${pseudo}@test.local`, firstName: pseudo, lastName: 'E2e',
      roles: [{ id: ROLE_IDS[roleName], name: roleName }],
    });
    // Already there (400 "pseudo taken" on a reused database): the login below tells.
    if (r.status >= 300) console.log(`register ${pseudo}: ${r.status}, account reused`);
  }

  const accounts = {} as Record<Role, Account>;
  mkdirSync(dirname(accountsFile), { recursive: true });
  for (const role of Object.keys(PSEUDOS) as Role[]) {
    const session = role === 'admin' ? admin : await Api.login(PSEUDOS[role], PASSWORD);
    accounts[role] = { id: session.user.id, pseudo: PSEUDOS[role], token: session.token };
    // Same shape and encoding as the app's LocalStorage.set('noctaris-session', ...).
    const value = '__q_objt|' + JSON.stringify({ accessToken: session.token, user: session.user });
    writeFileSync(authFile(role), JSON.stringify({
      cookies: [],
      origins: [{ origin: new URL(FRONT).origin, localStorage: [{ name: 'noctaris-session', value }] }],
    }));
  }
  writeFileSync(accountsFile, JSON.stringify({ api: API, front: FRONT, accounts }, null, 2));
});
