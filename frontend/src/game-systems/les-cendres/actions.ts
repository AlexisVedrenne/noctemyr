import type { SheetAction, UseSheetActions } from 'src/game-systems/core/sheetActions'
import { createSheet } from './sheet/sheetContext'
import { useCondition } from './sheet/useCondition'
import { STAT_KEYS, useStats } from './sheet/useStats'
import { useWeaponRolls } from './sheet/useWeaponRolls'
import { STAT_ICONS } from './types'

/** What the shortcut bar can do: the five stats, the damage of the weapons, a dose of medicine. */
export const useSheetActions: UseSheetActions = (props) => {
  const context = createSheet(props, () => {})
  const { st, sheet, canEdit } = context
  const { rollFormula, rollStat } = useStats(context)
  const { rollWeapon, weaponIcon } = useWeaponRolls(context)
  const { useMedicine: takeMedicine } = useCondition(context)

  return () => [
    ...STAT_KEYS.map((key): SheetAction => ({
      key: `stat.${key}`, group: st('stats'), label: st(`statNames.${key}`), icon: STAT_ICONS[key],
      hint: rollFormula(sheet.value[key]), run: () => rollStat(key),
    })),
    ...sheet.value.weapons.map((w): SheetAction => ({
      key: `weapon.${w.id}`, group: st('weapons'), label: w.name, icon: weaponIcon(w.type),
      hint: w.ammoMax > 0 ? `${w.damage} · ${w.ammo}/${w.ammoMax}` : w.damage, run: () => rollWeapon(w),
    })),
    {
      key: 'medicine', group: st('survival'), label: st('medicine'), icon: 'mdi-medical-bag',
      hint: `${st('useMedicineTip')} · ${sheet.value.medecine}/3`, disabled: !canEdit.value || sheet.value.medecine <= 0, run: takeMedicine,
    },
  ]
}
