import { useI18n } from 'vue-i18n';
import { Quasar } from 'quasar';
import { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from 'src/i18n';

const STORAGE_KEY = 'noctaris_locale';

const QUASAR_LANG_MAP: Record<SupportedLocale, () => Promise<{ default: unknown }>> = {
  fr: () => import('quasar/lang/fr'),
  en: () => import('quasar/lang/en-US'),
};

export function useLocale() {
  const { locale } = useI18n();

  async function setLocale(lang: SupportedLocale) {
    locale.value = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    const quasarLang = await QUASAR_LANG_MAP[lang]();
    Quasar.lang.set(quasarLang.default as Parameters<typeof Quasar.lang.set>[0]);
  }

  return {
    locale,
    setLocale,
    SUPPORTED_LOCALES,
    DEFAULT_LOCALE,
  };
}
