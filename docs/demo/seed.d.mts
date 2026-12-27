/** Types for the browser tests of the demo mode. */
export class Client {
  constructor(base: string, lang: string, token?: string | null);
  post(path: string, body?: unknown): Promise<unknown>;
  login(pseudo: string, password: string): Promise<Client>;
}
