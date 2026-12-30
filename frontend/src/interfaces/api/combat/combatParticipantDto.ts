export interface CombatParticipantDto {
  id: string
  combatSessionId: string
  tokenId?: string
  characterId?: string
  name: string
  initiative: number
  currentHp: number
  maxHp: number
  hpVisible: boolean
  /** Players only, a boss whose HP are hidden: the share its bar shows. */
  hpPercent?: number | null
  order: number
}
