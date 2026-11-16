export interface CombatTarget {
  participantId: string
  characterId?: string
  // Token visé : sa fiche propre est utilisée si le perso n'est pas lié.
  tokenId?: string | undefined
  name: string
  defense?: number | undefined
  currentHp?: number | undefined
  maxHp?: number | undefined
}
