import { aimedParticipant, damageParticipant } from '../../core/targetDamage'
import { parseSheet, type LesCendresWeapon, type WeaponType } from '../types'
import { injectSheet, type LesCendresSheetContext } from './sheetContext'

/** Damage rolls: with a target in the fight, its hit points go down (combat panel and sheet). `context`: given by the shortcuts, which run without the sheet. */
export function useWeaponRolls(context: LesCendresSheetContext = injectSheet()) {
  const { st, campaignId, roll } = context

  async function rollWeapon(w: LesCendresWeapon) {
    if (!campaignId.value) return
    const target = aimedParticipant()
    const label = target ? st('damageOn', { weapon: w.name, name: target.name }) : st('damage', { weapon: w.name })
    const msg = await roll(w.damage, label)
    if (target) await damageParticipant(target, msg?.diceTotal ?? 0, (sheetData) => parseSheet(sheetData).pvCurrent)
  }

  function weaponIcon(type: WeaponType) {
    if (type === 'ranged')    return 'mdi-pistol'
    if (type === 'explosive') return 'mdi-bomb'
    return 'mdi-knife'
  }

  return { rollWeapon, weaponIcon }
}
