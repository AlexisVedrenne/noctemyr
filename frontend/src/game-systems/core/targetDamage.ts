import { CampaignStore } from 'src/stores/campaign'
import { CombatStore } from 'src/stores/combat'
import { TokenStore } from 'src/stores/token'
import session from 'src/plugin/localStorage'
import type { CombatParticipantDto } from 'src/interfaces/api/combat/combatParticipantDto'
import { readSheet, saveSheet } from './sheetAccess'

/** Who is aimed at in the combat panel. */
export function aimedParticipant(): CombatParticipantDto | null {
  const combat = CombatStore()
  if (!combat.targetParticipantId) return null
  return combat.session?.participants.find((p) => p.id === combat.targetParticipantId) ?? null
}

/** Whether this user may change the sheet of a token: the GM, or the player it belongs to. */
export function mayChangeSheet(tokenId: string | null | undefined): boolean {
  if (isGm()) return true
  const userId = session.getUser()?.id
  return !!userId && TokenStore().allTokens.find((t) => t.id === tokenId)?.character?.owner?.id === userId
}
const isGm = () => ['Owner', 'GameMaster'].includes(CampaignStore().myRole ?? '')

/**
 * Takes damage off a participant: its sheet, and its line of the combat panel. Someone else's character: nothing,
 * the damage is said in the chat and the GM takes it off. `hpOf` reads the hit points of a sheet of the system
 * (null = never saved: its default values).
 */
export async function damageParticipant(target: CombatParticipantDto, damage: number, hpOf: (sheetData: string | null) => number): Promise<void> {
  if (damage <= 0 || !mayChangeSheet(target.tokenId)) return
  const combat = CombatStore()
  const campaignId = CampaignStore().currentCampaignId
  // The panel is the GM's; the server copies a sheet's hit points to it.
  if (isGm() && campaignId && combat.session)
    await combat.updateParticipant(campaignId, combat.session.id, target.id, { currentHp: Math.max(0, target.currentHp - damage) })
  if (!target.characterId) return
  const ref = { characterId: target.characterId, tokenId: target.tokenId }
  try {
    await saveSheet(ref, { pvCurrent: Math.max(0, hpOf(readSheet(ref) ?? null) - damage) })
  } catch { /* the roll is already in the chat */ }
}
