import type { CombatSessionDto } from './combatSessionDto'

/** A token enters the fight: the server rolls its initiative. */
export interface JoinCombatDto {
  tokenId: string
}

/** Initiative rolled by the server. */
export interface InitiativeRollDto {
  die: number
  roll: number
  bonus: number
  total: number
}

export interface JoinCombatResultDto {
  session: CombatSessionDto
  roll: InitiativeRollDto
}
