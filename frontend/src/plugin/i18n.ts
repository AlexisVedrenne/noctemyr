interface TranslatorHolder {
  global: { t: (key: string, named?: Record<string, unknown>) => string };
}

let instance: TranslatorHolder | null = null;

export function setI18n(i18n: unknown): void {
  instance = i18n as TranslatorHolder;
}

/** Traduction hors composant (stores, composables, boot). Retourne la clé si i18n pas encore initialisé. */
export function t(key: string, named?: Record<string, unknown>): string {
  return instance ? instance.global.t(key, named) : key;
}
