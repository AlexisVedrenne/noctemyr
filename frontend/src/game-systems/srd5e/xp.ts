import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto'
import { TokenStore } from 'src/stores/token'
import { readSheet, type SheetRef } from '../core/sheetAccess'
import { creatureOf } from './creatures'
import { parseSheet } from './types'

/** A fighter of the combat panel, as the XP award sees it. */
export interface XpFighter {
  /** Sheet behind the fighter: a token with its own copy (5 goblins = 5 sheets) or its character's. */
  ref: SheetRef
  /** Same sheet = same key (a character sharing one sheet across its tokens counts once as a recipient). */
  key: string
  name: string
  /** SRD creature: its XP (by Challenge Rating); null = a character with a class. */
  xp: number | null
  /** 0 Hit Points on its sheet: defeated (ticked by default). */
  defeated: boolean
}

/** The fighters of a combat, read from their sheets (participants without a character are left out). */
export function xpFighters(participants: readonly CombatParticipantDto[]): XpFighter[] {
  const tokens = TokenStore()
  return participants.filter((p) => p.characterId).map((p) => {
    const ref: SheetRef = { characterId: p.characterId!, tokenId: p.tokenId ?? null }
    const sheet = parseSheet(readSheet(ref))
    const ownSheet = !!p.tokenId && !!tokens.allTokens.find((t) => t.id === p.tokenId)?.sheetData
    const creature = creatureOf(sheet.monster)
    // The sheet is the truth (the participant's numbers are a mirror, zero for a hidden HP fighter).
    const defeated = sheet.pvCurrent <= 0
    return { ref, key: ownSheet ? `t:${p.tokenId}` : `c:${p.characterId}`, name: p.name, xp: creature ? creature.xp : null, defeated }
  })
}

/** Worth offering the award when a combat ends: a defeated SRD creature with XP and a character to give it to. */
export function hasXpToAward(participants: readonly CombatParticipantDto[]): boolean {
  const f = xpFighters(participants)
  return f.some((x) => x.xp != null && x.xp > 0 && x.defeated) && f.some((x) => x.xp == null)
}
