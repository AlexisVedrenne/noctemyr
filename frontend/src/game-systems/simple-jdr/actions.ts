import type { SheetAction, UseSheetActions } from 'src/game-systems/core/sheetActions'
import { rollCheck } from './diceFormulas'
import { createSheet } from './sheet/sheetContext'
import { useAttacks } from './sheet/useAttacks'
import { SPELL_ICONS, useSpellCasting } from './sheet/useSpellCasting'
import { useTechniques } from './sheet/useTechniques'
import { SPELLS, STAT_KEYS, TECHNIQUES } from './types'

/** What the shortcut bar can do: the attributes, the attacks, and the techniques or the spells of the talent. */
export const useSheetActions: UseSheetActions = (props) => {
  const context = createSheet(props, () => {})
  const { st, sheet, isMage, sendRoll } = context
  const { attackConfigs, resolveAttack } = useAttacks(context)
  const { castSpell } = useSpellCasting(context)
  const { applyTechnique } = useTechniques(context)

  return () => {
    const mana = sheet.value.manaCurrent
    const list: SheetAction[] = STAT_KEYS.map((key) => ({
      key: `stat.${key}`, group: st('section.stats'), label: st(`stats.${key}`), icon: 'mdi-dice-d20-outline',
      hint: rollCheck(sheet.value, key),
      run: () => sendRoll(rollCheck(sheet.value, key), st(`stats.${key}`)),
    }))
    for (const config of attackConfigs.value) list.push({
      key: `attack.${config.labelKey}`, group: st('section.actions'), label: st(`attack.${config.labelKey}`), icon: config.icon,
      run: () => resolveAttack(config),
    })
    if (isMage.value) for (const key of sheet.value.spells) list.push({
      key: `spell.${key}`, group: st('section.magic'), label: st(`spells.${key}.label`), icon: SPELL_ICONS[key],
      hint: st('cast', { cost: SPELLS[key].cost }), disabled: mana < SPELLS[key].cost,
      run: () => castSpell(key),
    })
    else for (const key of sheet.value.techniques) if (key) list.push({
      key: `technique.${key}`, group: st('section.techniquesTitle'), label: st(`techniques.${key}.label`), icon: TECHNIQUES[key].icon,
      hint: st('use', { cost: TECHNIQUES[key].cost }), disabled: mana < TECHNIQUES[key].cost,
      run: () => applyTechnique(key),
    })
    return list
  }
}
