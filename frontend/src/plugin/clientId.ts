const clientId: string =
  globalThis.crypto?.randomUUID?.() ??
  `cid-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default clientId;
