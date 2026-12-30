import { aimedParticipant, damageParticipant } from '../../core/targetDamage'
import { parseSheet, weaponDice, type VestigiaWeapon } from '../types'
import { injectSheet, type VestigiaSheetContext } from './sheetContext'

/** Damage rolls: with a target in the fight, its hit points go down (combat panel and sheet). `context`: given by the shortcuts, which run without the sheet. */
export function useWeaponRolls(context: VestigiaSheetContext = injectSheet()) {
  const { st, campaignId, roll } = context

  async function rollWeapon(w: VestigiaWeapon) {
    if (!campaignId.value) return
    const target = aimedParticipant()
    const label = target ? st('damageOn', { weapon: w.name, name: target.name }) : st('damage', { weapon: w.name })
    const msg = await roll(weaponDice(w), label)
    if (target) await damageParticipant(target, msg?.diceTotal ?? 0, (sheetData) => parseSheet(sheetData).pvCurrent)
  }

  return { rollWeapon }
}
