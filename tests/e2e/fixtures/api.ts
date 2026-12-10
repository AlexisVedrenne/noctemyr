import { API } from './env';

export interface ApiResult<T = unknown> {
  status: number;
  data: T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thin REST client for test data. Retries on 429 (5 logins / minute / IP). */
export class Api {
  constructor(private readonly token: string | null = null) {}

  async call<T = unknown>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(API + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Id': 'e2e',
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 429 && attempt < 6) {
        await sleep(15_000);
        continue;
      }
      const text = await res.text();
      let data: unknown = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      return { status: res.status, data: data as T };
    }
  }

  /** Like call, but throws on any status >= 300. */
  async must<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await this.call<T>(method, path, body);
    if (r.status >= 300) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }

  /** Uploads a file into a media folder (multipart, like the media explorer). */
  async upload(folderId: string, name: string, bytes: Buffer, type = 'image/png'): Promise<{ id: string }> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)], { type }), name);
    form.append('folderId', folderId);
    const res = await fetch(`${API}/media/upload`, {
      method: 'POST',
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
      body: form,
    });
    if (res.status >= 300) throw new Error(`upload ${name} -> ${res.status} ${await res.text()}`);
    return res.json() as Promise<{ id: string }>;
  }

  static async login(pseudo: string, password: string): Promise<{ token: string; user: { id: string } & Record<string, unknown> }> {
    return new Api().must('POST', '/auth/login', { pseudo, password });
  }
}
