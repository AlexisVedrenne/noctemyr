import { computed } from 'vue'
import { WEAPONS, type WeaponKey, type WeaponProperty } from '../data'
import { abilityMod, masteryAllowed, masteryCount, toppleDc, weaponAbility } from '../rules'
import type { Srd5eWeapon } from '../types'
import { injectSheet, type Srd5eSheetContext } from './sheetContext'
import { useSheetFormat } from './useSheetFormat'

/** Texts of a weapon of the SRD (Equipment, "Weapons"): name, table line, properties, mastery. */
export function useWeaponTexts(context: Srd5eSheetContext = injectSheet()) {
  const { s, st } = context
  const { locale, rangeText, weightText, costText } = useSheetFormat()

  /** Properties of a weapon as the SRD writes them: "Versatile (1d10)", "Thrown (20/60 ft.)", "Ammunition (80/320 ft.; Arrow)". */
  function weaponProps(k: WeaponKey): { key: WeaponProperty; label: string }[] {
    const w: { props: readonly WeaponProperty[]; versatile?: string; range?: readonly [number, number]; ammo?: string; unlessMounted?: boolean } = WEAPONS[k]
    return w.props.map((p) => {
      let label = st(`props.${p}`)
      if (p === 'versatile' && w.versatile) label += ` (${w.versatile})`
      else if (p === 'thrown' && w.range) label += ` (${rangeText(w.range)})`
      else if (p === 'ammunition' && w.range) label += ` (${rangeText(w.range)}${locale.value === 'fr' ? ' ; ' : '; '}${st(`ammo.${w.ammo}`)})`
      else if (p === 'twoHanded' && w.unlessMounted) label += ` (${st('unlessMounted')})`
      return { key: p, label }
    })
  }
  const weaponMeta = (k: WeaponKey) =>
    [st(`weaponCat.${WEAPONS[k].martial ? 'martial' : 'simple'}`), `${WEAPONS[k].damage} ${st(`damageTypes.${WEAPONS[k].type}`)}`, weightText(WEAPONS[k].weight), costText(WEAPONS[k].cost)]
      .filter(Boolean).join(' · ')

  function weaponLabel(w: Srd5eWeapon): string {
    return `${st(`weapons.${w.key}`)}${w.magic ? ` +${w.magic}` : ''}`
  }

  /** Weapon Mastery: kinds chosen among those allowed, up to the count of the class at its level. */
  const masteryMax = computed(() => masteryCount(s.value))
  function masteryTip(w: Srd5eWeapon): string {
    const m = WEAPONS[w.key].mastery
    const parts = [st(`masteriesInfo.${m}`)]
    if (!masteryAllowed(s.value, w.key)) parts.push(st('masteryNotAllowed'))
    else if (!s.value.masteries.includes(w.key) && s.value.masteries.length >= masteryMax.value) parts.push(st('masteryFull'))
    parts.push(st('masteryRest'))
    return parts.join(' ')
  }
  /** The number a mastery needs: Topple's DC, Graze's damage. */
  function masteryValue(w: Srd5eWeapon): string {
    const m = WEAPONS[w.key].mastery
    if (m === 'topple') return st('toppleDc', { n: toppleDc(s.value, w.key) })
    if (m === 'graze') return st('grazeDamage', { n: Math.max(0, abilityMod(s.value, weaponAbility(s.value, w.key))) })
    return ''
  }
  return { weaponProps, weaponMeta, weaponLabel, masteryMax, masteryTip, masteryValue }
}
