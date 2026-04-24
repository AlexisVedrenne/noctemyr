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
  order: number
}
