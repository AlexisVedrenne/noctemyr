import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Quasar } from 'quasar';
import { SUPPORTED_LOCALES, type SupportedLocale } from 'src/i18n';

export const LOCALE_STORAGE_KEY = 'noctaris_locale';

export const QUASAR_LANG_MAP: Record<SupportedLocale, () => Promise<{ default: unknown }>> = {
  fr: () => import('quasar/lang/fr'),
  en: () => import('quasar/lang/en-US'),
};

export async function applyQuasarLang(locale: SupportedLocale): Promise<void> {
  const lang = await QUASAR_LANG_MAP[locale]();
  Quasar.lang.set(lang.default as Parameters<typeof Quasar.lang.set>[0]);
}

/** Current UI language and a setter that also persists it and switches Quasar's own strings. */
export function useLocale() {
  const { locale } = useI18n({ useScope: 'global' });
  const current = computed(() => locale.value as SupportedLocale);

  async function setLocale(next: SupportedLocale) {
    locale.value = next;
    try { localStorage.setItem(LOCALE_STORAGE_KEY, next); } catch { /* private mode */ }
    document.documentElement.lang = next;
    await applyQuasarLang(next);
  }

  return { locale: current, locales: SUPPORTED_LOCALES, setLocale };
}
