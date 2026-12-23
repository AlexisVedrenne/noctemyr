import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Name of the app, read where the front reads it. */
export const APP_NAME = (JSON.parse(readFileSync(new URL('../../../frontend/package.json', import.meta.url), 'utf8')) as { productName: string }).productName;

// Where the app under test runs. Defaults = the throwaway test environment
// (backend 5099 on an empty database, front 9100), never the dev instance.
export const FRONT = process.env.E2E_FRONT ?? 'http://localhost:9100';
export const API = process.env.E2E_API ?? 'http://localhost:5099/api';

export const PASSWORD = 'Test-Password-123!';

// Accounts created by auth.setup.ts. `admin` is the bootstrap SuperAdmin, the
// same one the integration tests create, so both suites can share a database.
export const PSEUDOS = { admin: 'admin', gm: 'e2e-mj', player: 'e2e-joueur' } as const;
export type Role = keyof typeof PSEUDOS;

export const VIEWPORT = { width: 1440, height: 900 };
export const LOCALE = 'fr-FR';

export const authFile = (role: Role) => fileURLToPath(new URL(`../.auth/${role}.json`, import.meta.url));
export const accountsFile = fileURLToPath(new URL('../.auth/accounts.json', import.meta.url));
