export type { SimpleJdrSheet } from './simple-jdr/types'
export * from './simple-jdr/types'
export * from './simple-jdr/diceFormulas'

export const GAME_SYSTEM_KEYS = ['simple-jdr'] as const
export type GameSystemKey = typeof GAME_SYSTEM_KEYS[number]

export const GAME_SYSTEM_LABELS: Record<GameSystemKey, string> = {
  'simple-jdr': 'Simple JDR',
}
