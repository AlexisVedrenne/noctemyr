import { useI18n } from 'vue-i18n'

/**
 * Texts of one game system (its i18n.ts, merged under systems.<key> by the registry).
 * `st('weapons.epee')` = t('systems.<key>.weapons.epee'). Follows the page language;
 * a roll label sent to the chat is therefore in the language of who rolls.
 */
export function useSystemI18n(key: string) {
  const { t } = useI18n()
  /** `plural` = count choosing between 'one | many' forms of the message. */
  function st(path: string, named?: Record<string, unknown>, plural?: number): string {
    const full = `systems.${key}.${path}`
    if (plural !== undefined) return t(full, named ?? {}, plural)
    return named ? t(full, named) : t(full)
  }
  return { st, t }
}
