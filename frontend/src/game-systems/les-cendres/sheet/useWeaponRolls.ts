import { CombatStore } from 'src/stores/combat'
import { readSheet, saveSheet } from '../../core/sheetAccess'
import { parseSheet, type LesCendresWeapon, type WeaponType } from '../types'
import { injectSheet } from './sheetContext'

/** Damage rolls: with a target in the fight, its hit points go down (combat panel and sheet). */
export function useWeaponRolls() {
  const { st, campaignId, roll } = injectSheet()
  const combatStore = CombatStore()

  async function rollWeapon(w: LesCendresWeapon) {
    const campaign = campaignId.value
    if (!campaign) return
    const target = (combatStore.targetParticipantId && combatStore.session)
      ? combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId) ?? null
      : null
    const label = target ? st('damageOn', { weapon: w.name, name: target.name }) : st('damage', { weapon: w.name })
    const msg = await roll(w.damage, label)

    const total = msg?.diceTotal
    if (!total || total <= 0 || !target || !combatStore.session) return

    try {
      await combatStore.updateParticipant(campaign, combatStore.session.id, target.id, {
        currentHp: Math.max(0, target.currentHp - total),
      })
    } catch { /* the roll is already in the chat */ }

    if (target.characterId) {
      const ref = { characterId: target.characterId, tokenId: target.tokenId }
      const current = readSheet(ref)
      if (current) {
        try {
          await saveSheet(ref, { pvCurrent: Math.max(0, parseSheet(current).pvCurrent - total) })
        } catch { /* the roll is already in the chat */ }
      }
    }
  }

  function weaponIcon(type: WeaponType) {
    if (type === 'ranged')    return 'mdi-pistol'
    if (type === 'explosive') return 'mdi-bomb'
    return 'mdi-knife'
  }

  return { rollWeapon, weaponIcon }
}
