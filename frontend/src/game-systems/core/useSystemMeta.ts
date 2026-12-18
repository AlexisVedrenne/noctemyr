import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SupportedLocale } from 'src/i18n'
import { gameSystemRegistry } from './GameSystemRegistry'

/**
 * What the front code says about a game system (logo, summary, genres, rules), in the
 * app's language. A system without front code (key unknown) gives nothing.
 */
export function useSystemMeta() {
  const { locale } = useI18n()
  const lang = computed<SupportedLocale>(() => (locale.value === 'en' ? 'en' : 'fr'))

  return {
    lang,
    logo: (key: string | null | undefined): string | null => (key ? gameSystemRegistry.get(key)?.logo ?? null : null),
    summary: (key: string | null | undefined): string => (key ? gameSystemRegistry.get(key)?.summary[lang.value] ?? '' : ''),
    genres: (key: string | null | undefined): string[] => (key ? gameSystemRegistry.get(key)?.genres[lang.value] ?? [] : []),
    /** Rules as Markdown, in the app's language; '' when the system has no front code. */
    loadRules: async (key: string | null | undefined): Promise<string> => {
      const sys = key ? gameSystemRegistry.get(key) : undefined
      return sys ? sys.loadRules(lang.value) : ''
    },
  }
}
