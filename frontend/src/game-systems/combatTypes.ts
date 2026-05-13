export interface CombatTarget {
  participantId: string
  characterId?: string
  name: string
  defense?: number | undefined
  currentHp?: number | undefined
  maxHp?: number | undefined
}
