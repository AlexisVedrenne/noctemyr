import type { ClassKey } from '../data'

/** The glyph of each class (crest of the sheet, cards of the guided creation). */
export const CLASS_ICONS: Record<ClassKey, string> = {
  barbarian: 'mdi-axe', bard: 'mdi-music', cleric: 'mdi-white-balance-sunny', druid: 'mdi-leaf', fighter: 'mdi-sword-cross',
  monk: 'mdi-hand-back-right', paladin: 'mdi-sword', ranger: 'mdi-bow-arrow', rogue: 'mdi-knife-military',
  sorcerer: 'mdi-fire', warlock: 'mdi-eye', wizard: 'mdi-wizard-hat',
}
