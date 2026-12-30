import { computed } from 'vue'
import { CombatStore } from 'src/stores/combat'
import { readPublicSheet, readSheet } from '../../core/sheetAccess'
import { parseSheet, statPool, type StatKey } from '../types'
import { injectSheet, type VestigiaSheetContext } from './sheetContext'

/** Attributes: points of the creation, free progression afterwards, pools of d10 (with the target's resistance). `context`: given by the shortcuts, which run without the sheet. */
export function useAttributes(context: VestigiaSheetContext = injectSheet()) {
  const { st, sheet, campaignId, patch, roll } = context
  const combatStore = CombatStore()
  const pool = computed(() => statPool(sheet.value))

  const inProgressionMode = computed(() => pool.value.used >= pool.value.total)

  async function adjustStat(key: StatKey, delta: number) {
    const cur = sheet.value[key]
    if (delta > 0) {
      if (!inProgressionMode.value) {
        // Creation: points of the pool, 2 at most.
        if (pool.value.used >= pool.value.total || cur >= 2) return
      }
      // Progression: no limit.
    } else {
      if (cur <= 0) return
    }
    await patch({ [key]: cur + delta })
  }

  function canIncrease(key: StatKey) {
    if (inProgressionMode.value) return true
    return pool.value.used < pool.value.total && sheet.value[key] < 2
  }

  function canDecrease(key: StatKey) {
    return sheet.value[key] > 0
  }

  async function adjustPool(delta: number) {
    const next = Math.max(0, sheet.value.statPool + delta)
    await patch({ statPool: next })
  }

  /** Pool of d10: 4 + the attribute. */
  function poolFor(val: number) { return 4 + val }

  async function rollStat(key: StatKey) {
    if (!campaignId.value) return
    const n = poolFor(sheet.value[key])
    const baseLabel = st(`stats.${key}`)

    let fullLabel = baseLabel
    if (combatStore.targetParticipantId && combatStore.session) {
      const target = combatStore.session.participants.find(p => p.id === combatStore.targetParticipantId)
      if (target) {
        let resistance = 0
        if (target.characterId) {
          const ref = { characterId: target.characterId, tokenId: target.tokenId }
          const known = readPublicSheet(ref)
          const targetSheet = known ? null : readSheet(ref)
          if (known) resistance = known.defense ?? 0
          else if (targetSheet) {
            try { resistance = parseSheet(targetSheet).resistance } catch { resistance = 0 }
          }
        }
        fullLabel = resistance > 0
          ? `${st('vs', { label: baseLabel, name: target.name })}·R:${resistance}`
          : st('vs', { label: baseLabel, name: target.name })
      }
    }

    await roll(`${n}d10`, fullLabel)
  }

  return { pool, inProgressionMode, adjustStat, canIncrease, canDecrease, adjustPool, poolFor, rollStat }
}
