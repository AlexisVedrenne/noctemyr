import { LocalStorage } from 'quasar';
import type { UserDto } from 'src/interfaces/api/user/userDto';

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
  LocalStorage.set(baseSession, session);
}

function getSession(): SessionData | null {
  return LocalStorage.getItem<SessionData>(baseSession);
}

function destroySession(): void {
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
  if (session?.accessToken) {
    return session.accessToken;
  }
  document.location.href = '/';
  return null;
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
