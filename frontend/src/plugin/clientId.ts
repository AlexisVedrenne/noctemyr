// X-Client-Id: lets a client skip the echo of its own changes. One per tab, kept in memory only:
// in localStorage every tab of the browser shared it and ignored the others' changes.
const clientId: string =
  globalThis.crypto?.randomUUID?.() ?? `cid-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export default clientId;
