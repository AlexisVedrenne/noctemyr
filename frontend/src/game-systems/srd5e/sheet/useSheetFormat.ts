import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSystemI18n } from '../../core/useSystemI18n'
import type { Coin } from '../data'
import { feetToMeters } from '../rules'

/** Numbers of the sheet as the SRD of the page language writes them (metres and kilograms in French). */
export function useSheetFormat() {
  const { st } = useSystemI18n('srd5e')
  const { locale } = useI18n()
  const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
  function distance(feet: number): string {
    return locale.value === 'fr' ? st('speedValue', { n: numberFormat.value.format(feetToMeters(feet)) }) : st('speedValue', { n: feet })
  }
  /** 1 lb = 0.5 kg in the French SRD. */
  function weightText(lb: number): string {
    if (!lb) return ''
    return st('weight', { n: numberFormat.value.format(locale.value === 'fr' ? lb / 2 : lb) })
  }
  const costText = (c: [number, Coin]) => `${numberFormat.value.format(c[0])} ${st(`coinsShort.${c[1]}`)}`
  /** "6/18 m" or "20/60 ft." */
  function rangeText(r: readonly [number, number]): string {
    return locale.value === 'fr'
      ? `${numberFormat.value.format(feetToMeters(r[0]))}/${st('speedValue', { n: numberFormat.value.format(feetToMeters(r[1])) })}`
      : `${r[0]}/${st('speedValue', { n: r[1] })}`
  }
  return { locale, numberFormat, distance, weightText, costText, rangeText }
}
