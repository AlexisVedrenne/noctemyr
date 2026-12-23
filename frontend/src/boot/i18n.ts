import { defineBoot } from '#q-app/wrappers';
import { createI18n } from 'vue-i18n';
import { setI18n } from 'src/plugin/i18n';
import messages, { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from 'src/i18n';
import { LOCALE_STORAGE_KEY, applyQuasarLang } from 'src/composables/ui/useLocale';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';

export type MessageLanguages = keyof typeof messages;
export type MessageSchema = (typeof messages)['fr'];

/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends MessageSchema {}
  export interface DefineDateTimeFormat {}
  export interface DefineNumberFormat {}
}
/* eslint-enable @typescript-eslint/no-empty-object-type */

function detectLocale(): SupportedLocale {
  const locales = SUPPORTED_LOCALES as string[];
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && locales.includes(stored)) return stored as SupportedLocale;
  const browser = navigator.language.slice(0, 2);
  return locales.includes(browser) ? (browser as SupportedLocale) : DEFAULT_LOCALE;
}

export default defineBoot(async ({ app }) => {
  const locale = detectLocale();

  const i18n = createI18n({
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    legacy: false,
    messages,
  });

  app.use(i18n);
  setI18n(i18n);

  // Each game system ships its own texts (game-systems/<key>/i18n.ts), merged under systems.<key>.
  gameSystemRegistry.setMessagesSink((key, systemMessages) => {
    for (const loc of SUPPORTED_LOCALES) {
      i18n.global.mergeLocaleMessage(loc, { systems: { [key]: systemMessages[loc] } } as unknown as MessageSchema);
    }
  });

  document.documentElement.lang = locale;
  await applyQuasarLang(locale);
});
