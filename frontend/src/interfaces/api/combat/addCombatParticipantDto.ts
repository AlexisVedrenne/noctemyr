export interface AddCombatParticipantDto {
  characterId?: string
  name: string
  initiative: number
  currentHp: number
  maxHp: number
  hpVisible: boolean
}
