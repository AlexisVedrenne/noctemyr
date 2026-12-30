import type { SheetAction, UseSheetActions } from 'src/game-systems/core/sheetActions'
import { createSheet } from './sheet/sheetContext'
import { useAttributes } from './sheet/useAttributes'
import { useWeaponRolls } from './sheet/useWeaponRolls'
import { STAT_KEYS, weaponDice } from './types'

/** What the shortcut bar can do: the pools of the attributes, the damage of the weapons. */
export const useSheetActions: UseSheetActions = (props) => {
  const context = createSheet(props, () => {})
  const { st, sheet } = context
  const { poolFor, rollStat } = useAttributes(context)
  const { rollWeapon } = useWeaponRolls(context)

  return () => [
    ...STAT_KEYS.map((key): SheetAction => ({
      key: `stat.${key}`, group: st('attributes'), label: st(`stats.${key}`), icon: 'mdi-dice-multiple',
      hint: `${poolFor(sheet.value[key])}d10`, run: () => rollStat(key),
    })),
    ...sheet.value.weapons.map((w): SheetAction => ({
      key: `weapon.${w.id}`, group: st('weapons'), label: w.name, icon: 'mdi-sword',
      // No dice for some kinds: the GM decides.
      hint: weaponDice(w) || st('gmDecides'), disabled: !weaponDice(w), run: () => rollWeapon(w),
    })),
  ]
}
