import type { Client } from './seed.mjs';

export function prepareTable(admin: Client, lang: 'fr' | 'en'): Promise<{ campaign: string; accountIds: string[] }>;
