/** POST campaign/{id}/combat/{sessionId}/hp. Mirror of DTOs/Combat/ApplyCombatHpDto.cs. */
export interface ApplyCombatHpDto {
  participantIds: string[]
  /** Positive amount of HP. */
  amount: number
  kind: CombatHpKind
}

export type CombatHpKind = 'damage' | 'heal'
