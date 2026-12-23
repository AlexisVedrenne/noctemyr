import { CombatStore } from 'src/stores/combat'
import { readSheet, saveSheet } from '../../core/sheetAccess'
import { parseSheet, weaponDice, type VestigiaWeapon } from '../types'
import { injectSheet } from './sheetContext'

/** Damage rolls: with a target in the fight, its hit points go down (combat panel and sheet). */
export function useWeaponRolls() {
  const { st, campaignId, roll } = injectSheet()
  const combatStore = CombatStore()

  async function rollWeapon(w: VestigiaWeapon) {
    const campaign = campaignId.value
    if (!campaign) return

    const target = (combatStore.targetParticipantId && combatStore.session)
      ? combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId) ?? null
      : null

    const dice = weaponDice(w)
    const label = target
      ? st('damageOn', { weapon: w.name, name: target.name })
      : st('damage', { weapon: w.name })

    const msg = await roll(dice, label)

    const total = msg?.diceTotal
    if (!total || total <= 0 || !target || !combatStore.session) {
      return
    }

    // The participant of the combat panel…
    const newCombatHp = Math.max(0, target.currentHp - total)
    try {
      await combatStore.updateParticipant(campaign, combatStore.session.id, target.id, { currentHp: newCombatHp })
    } catch (e) {
      console.error('[Vestigia] updateParticipant FAILED', e)
    }

    // …then the sheet of its character.
    if (target.characterId) {
      const ref = { characterId: target.characterId, tokenId: target.tokenId }
      const current = readSheet(ref)
      if (current) {
        try {
          const newPv = Math.max(0, parseSheet(current).pvCurrent - total)
          await saveSheet(ref, { pvCurrent: newPv })
        } catch { /* the roll is already in the chat */ }
      }
    }
  }

  return { rollWeapon }
}
