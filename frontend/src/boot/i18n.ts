import { defineBoot } from '#q-app/wrappers';
import { createI18n } from 'vue-i18n';
import { Quasar } from 'quasar';
import { setI18n } from 'src/plugin/i18n';
import messages, { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from 'src/i18n';

export type MessageLanguages = keyof typeof messages;
export type MessageSchema = (typeof messages)['fr'];

/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends MessageSchema {}
  export interface DefineDateTimeFormat {}
  export interface DefineNumberFormat {}
}
/* eslint-enable @typescript-eslint/no-empty-object-type */

const STORAGE_KEY = 'noctaris_locale';

const QUASAR_LANG_MAP: Record<SupportedLocale, () => Promise<{ default: unknown }>> = {
  fr: () => import('quasar/lang/fr'),
  en: () => import('quasar/lang/en-US'),
};

function detectLocale(): SupportedLocale {
  const locales = SUPPORTED_LOCALES as string[];
  const stored = localStorage.getItem(STORAGE_KEY);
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

  const lang = await QUASAR_LANG_MAP[locale]();
  Quasar.lang.set(lang.default as Parameters<typeof Quasar.lang.set>[0]);
});
