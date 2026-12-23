import { computed } from 'vue'
import { ARMORS, ARMOR_KEYS, type ArmorKey } from '../data'
import { armorOf, armorTooHeavy, armorUntrained, hasFeat, shieldUseless, unarmoredKind } from '../rules'
import { useSrdTexts } from '../texts'
import { injectSheet } from './sheetContext'
import { useSheetFormat } from './useSheetFormat'

/** Armor worn and Shield (Equipment, "Armor"): choices, how the AC is made, warnings. */
export function useArmor() {
  const { s, st, patch } = injectSheet()
  const { distance, weightText, costText } = useSheetFormat()
  const { nameOf } = useSrdTexts()

  const acFormula = computed(() => {
    if (s.value.acMode === 'manual') return st('acManual')
    const armor = armorOf(s.value)
    if (armor && s.value.armorKey) return st('acFromArmor', { armor: st(`armors.${s.value.armorKey}`), formula: st(`armorFormula.${armor.category}`, { base: armor.base }) }) + (hasFeat(s.value, 'defense') ? ` + 1 (${nameOf('feat.defense')})` : '')
    return `${st('acUnarmored')} : ${st(`acUnarmoredFormula.${unarmoredKind(s.value)}`)}`
  })
  const armorOptions = computed(() => [
    { value: null, label: st('noArmor'), caption: '' },
    ...ARMOR_KEYS.map((k) => {
      const a = ARMORS[k]
      const extra = [a.str ? `${st('abbr.str')} ${a.str}` : '', a.stealthDis ? st('armorStealth') : '', weightText(a.weight), costText(a.cost)].filter(Boolean)
      return { value: k, label: st(`armors.${k}`), caption: `${st(`armorCats.${a.category}`)} · ${st('ac')} ${st(`armorFormula.${a.category}`, { base: a.base })} · ${extra.join(' · ')}` }
    }),
  ])
  const setArmor = (key: ArmorKey | null) => patch({ armorKey: key })
  /** Warnings of the armor worn: training, Strength, Stealth, Shield. */
  const armorWarnings = computed(() => {
    const w: string[] = []
    const armor = armorOf(s.value)
    if (armorUntrained(s.value)) w.push(st('armorUntrained'))
    if (armorTooHeavy(s.value) && armor?.str) w.push(st('armorTooHeavy', { n: armor.str, speed: distance(10) }))
    if (armor?.stealthDis) w.push(st('armorStealth'))
    if (shieldUseless(s.value)) w.push(st('shieldUntrained'))
    return w
  })
  return { acFormula, armorOptions, setArmor, armorWarnings }
}
