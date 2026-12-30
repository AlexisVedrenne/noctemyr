import { computed } from 'vue'
import type { StatKey } from '../types'
import { injectSheet, type LesCendresSheetContext } from './sheetContext'

export const STAT_KEYS: StatKey[] = ['muscle', 'instinct', 'debrouille', 'gueule', 'cran']

/** The five stats: points of the creation, free progression afterwards, 2d6 rolls. `context`: given by the shortcuts, which run without the sheet. */
export function useStats(context: LesCendresSheetContext = injectSheet()) {
  const { st, sheet, patch, roll } = context

  const statPool = computed(() => {
    const s = sheet.value
    const used = s.muscle + s.instinct + s.debrouille + s.gueule + s.cran
    // Every stat starts at -1, five of them: +5 on both sides.
    return { used: used + 5, total: sheet.value.statPool + 5 }
  })

  const inProgressionMode = computed(() => statPool.value.used >= statPool.value.total)

  async function adjustStat(key: StatKey, delta: number) {
    const cur = sheet.value[key]
    const next = cur + delta
    if (next < -1 || next > 3) return
    if (!inProgressionMode.value && delta > 0 && (statPool.value.used >= statPool.value.total || cur >= 2)) return
    if (delta < 0 && cur <= -1) return
    await patch({ [key]: next })
  }

  function canIncrease(key: StatKey) {
    if (sheet.value[key] >= 3) return false
    if (inProgressionMode.value) return true
    return statPool.value.used < statPool.value.total && sheet.value[key] < 2
  }

  function canDecrease(key: StatKey) {
    return sheet.value[key] > -1
  }

  async function adjustPool(delta: number) {
    await patch({ statPool: Math.max(0, sheet.value.statPool + delta) })
  }

  function modLabel(val: number): string {
    return val >= 0 ? `+${val}` : `${val}`
  }

  function rollFormula(mod: number): string {
    if (mod === 0) return '2d6'
    if (mod > 0)  return `2d6+${mod}`
    return `2d6-${Math.abs(mod)}`
  }

  async function rollStat(key: StatKey) {
    await roll(rollFormula(sheet.value[key]), st(`statNames.${key}`))
  }

  return { statPool, inProgressionMode, adjustStat, canIncrease, canDecrease, adjustPool, modLabel, rollFormula, rollStat }
}
