export interface CombatTarget {
  participantId: string
  name: string
  defense?: number | undefined
  currentHp?: number | undefined
  maxHp?: number | undefined
}
