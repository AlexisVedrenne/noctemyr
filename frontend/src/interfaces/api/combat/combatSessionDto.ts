import type { CombatParticipantDto } from './combatParticipantDto'

export interface CombatSessionDto {
  id: string
  campaignId: string
  mapStageId?: string
  status: 'Active' | 'Ended'
  currentTurnIndex: number
  roundNumber: number
  participants: CombatParticipantDto[]
  createdAt: string
  updatedAt: string
}
