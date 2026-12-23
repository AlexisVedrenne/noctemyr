import { computed } from 'vue'
import { VALUE_MAX, VALUE_MIN, clamp, gaugeOf, hpOf } from '../types'
import { injectSheet } from './sheetContext'

export interface Res { key: string; name: string; color: string; current: number; max: number; bonus: number; formula: string | null }
const HP_COLOR = '#ef4444'

/** HP and the GM's gauges: current value, maximum typed or from a formula. */
export function useGauges(context = injectSheet()) {
  const { t, config, sheet, patch } = context

  const resources = computed<Res[]>(() => [
    { key: 'hp', name: t('game.genericSheet.hp'), color: HP_COLOR, ...hpOf(config.value, sheet.value) },
    ...config.value.gauges.map((g) => ({ key: g.id, name: g.name, color: g.color, ...gaugeOf(sheet.value, g, config.value) })),
  ])

  /** "10 + Constitution × 2 + 4": the GM's formula and the character's adjustment. */
  function maxTitle(r: Res): string | undefined {
    if (!r.formula) return undefined
    return r.bonus ? `${r.formula} ${r.bonus > 0 ? '+' : '−'} ${Math.abs(r.bonus)}` : r.formula
  }

  const ratio = (r: Res) => (r.max > 0 ? clamp(r.current / r.max, 0, 1) : 0)

  function adjust(key: string, delta: number) {
    const res = resources.value.find((r) => r.key === key)
    if (!res) return
    const current = clamp(res.current + delta, 0, res.max)
    if (key === 'hp') void patch({ pvCurrent: current })
    else void patch({ gauges: { [key]: { current, max: res.max, bonus: res.bonus } } })
  }

  function setMax(key: string, value: number) {
    if (!Number.isFinite(value)) return
    const max = clamp(Math.round(value), 1, VALUE_MAX)
    const res = resources.value.find((r) => r.key === key)
    if (key === 'hp') void patch({ pvMax: max, pvCurrent: Math.min(sheet.value.pvCurrent, max) })
    else void patch({ gauges: { [key]: { current: Math.min(res?.current ?? max, max), max, bonus: res?.bonus ?? 0 } } })
  }

  /** The character's adjustment of a maximum from a formula; the server recomputes the maximum. */
  function setBonus(key: string, value: number) {
    if (!Number.isFinite(value)) return
    const bonus = clamp(Math.round(value), VALUE_MIN, VALUE_MAX)
    const res = resources.value.find((r) => r.key === key)
    if (!res) return
    const max = res.max - res.bonus + bonus
    if (key === 'hp') void patch({ pvBonus: bonus, pvCurrent: Math.min(res.current, Math.max(1, max)) })
    else void patch({ gauges: { [key]: { current: Math.min(res.current, Math.max(0, max)), max, bonus } } })
  }

  return { resources, maxTitle, ratio, adjust, setMax, setBonus }
}
