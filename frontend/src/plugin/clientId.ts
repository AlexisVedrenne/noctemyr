const STORAGE_KEY = 'noctaris-client-id';
let stored = localStorage.getItem(STORAGE_KEY);
if (!stored) {
  stored = globalThis.crypto?.randomUUID?.() ?? `cid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(STORAGE_KEY, stored);
}

const clientId: string = stored;
export default clientId;
