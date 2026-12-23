import { computed } from 'vue'
import { useSystemI18n } from '../../core/useSystemI18n'
import type { ArmorKey, WeaponKey } from '../data'
import { BACKGROUND_EQUIPMENT, CLASS_EQUIPMENT, type Gear } from '../progression'
import type { Srd5eWeapon } from '../types'
import type { WizardDraft } from './useWizardDraft'

/** Starting equipment (option A, B or C of the class and of the background), sorted for the sheet and the inventory. */
export function useWizardGear(d: WizardDraft) {
  const { st } = useSystemI18n('srd5e')

  const classOptions = computed(() => (d.classKey ? CLASS_EQUIPMENT[d.classKey] : []))
  const bgOptions = computed(() => (d.backgroundKey ? BACKGROUND_EQUIPMENT[d.backgroundKey] : []))
  function gearLabel(g: Gear): string {
    if ('w' in g) {
      const name = st(`weapons.${g.w}`)
      const label = g.focus ? st(`gear.focus.${g.focus}`, { weapon: name }) : name
      return g.n && g.n > 1 ? `${g.n} × ${label}` : label
    }
    if ('a' in g) return st(`armors.${g.a}`)
    if ('shield' in g) return st('shieldName')
    if ('g' in g) return g.n && g.n > 1 ? `${g.n} × ${st(`gear.${g.g}`)}` : st(`gear.${g.g}`)
    return st('wiz.gold', { n: g.gp })
  }
  const chosenGear = computed((): Gear[] => [...(classOptions.value[d.classEquip] ?? []), ...(bgOptions.value[d.bgEquip] ?? [])])

  const weapons = computed((): Srd5eWeapon[] => {
    const by = new Map<WeaponKey, number>()
    for (const g of chosenGear.value) if ('w' in g) by.set(g.w, (by.get(g.w) ?? 0) + (g.n ?? 1))
    return [...by].map(([key, qty]) => ({ id: crypto.randomUUID(), key, magic: 0, qty }))
  })
  const armorKey = computed((): ArmorKey | null => { const a = chosenGear.value.find((g): g is { a: ArmorKey } => 'a' in g); return a ? a.a : null })
  const shield = computed(() => chosenGear.value.some((g) => 'shield' in g))
  const gold = computed(() => chosenGear.value.reduce((sum, g) => sum + ('gp' in g ? g.gp : 0), 0))
  const items = computed(() => {
    const by = new Map<string, number>()
    for (const g of chosenGear.value) if ('g' in g) by.set(g.g, (by.get(g.g) ?? 0) + (g.n ?? 1))
    return [...by].map(([key, n]) => ({ key, n }))
  })

  return { classOptions, bgOptions, gearLabel, chosenGear, weapons, armorKey, shield, gold, items }
}
