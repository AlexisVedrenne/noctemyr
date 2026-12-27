import { LocalStorage } from 'quasar';
import type { UserDto } from 'src/interfaces/api/user/userDto';
import { clearDemoTable, demoSession, forgetDemo } from 'src/plugin/demoSession';

interface SessionData {
  accessToken: string;
  user: UserDto;
}

interface StorageSouvenir {
  souvenir: string;
}

const baseSession = 'noctaris-session';
const baseStorageSouvenir = 'noctaris-souvenir';
const baseDarkMode = 'noctaris-dark-mode';

// ✅ SESSION
function setSession(session: SessionData): void {
  // Signing in (the administrator of a demo instance) takes over from the visitor's table.
  forgetDemo();
  LocalStorage.set(baseSession, session);
}

function getSession(): SessionData | null {
  return demoSession() ?? LocalStorage.getItem<SessionData>(baseSession);
}

function destroySession(): void {
  clearDemoTable();
  LocalStorage.remove(baseSession);
}

// ✅ DARK MODE
function setDark(val: boolean): void {
  LocalStorage.set(baseDarkMode, val);
}

function getDark(): boolean | null {
  return LocalStorage.getItem<boolean>(baseDarkMode);
}

// ✅ TOKEN
function getToken(): string | null {
  const session = getSession();
  return session?.accessToken ?? null;
}

// ✅ SOUVENIR (pseudo sauvegardé)
function setSouvenir(pseudo: string): void {
  LocalStorage.set(baseStorageSouvenir, { souvenir: pseudo });
}

function getSouvenir(): string | null {
  return LocalStorage.getItem<StorageSouvenir>(baseStorageSouvenir)?.souvenir ?? null;
}

function removeSouvenir(): void {
  LocalStorage.remove(baseStorageSouvenir);
}

// ✅ USER
function getUser(): UserDto | null {
  const session = getSession();
  return session?.user ?? null;
}

function getEmail(): string | null {
  return getUser()?.email ?? null;
}

// ✅ EXPORT
const session = {
  setSession,
  getSession,
  getUser,
  getToken,
  destroySession,
  setSouvenir,
  getSouvenir,
  removeSouvenir,
  getEmail,
  setDark,
  getDark,
};

export default session;
