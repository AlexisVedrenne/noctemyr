import { injectSheet } from './sheetContext'

/** Hit points, endurance, resistance and rests. */
export function useCondition() {
  const { sheet, patch } = injectSheet()

  async function adjustPv(delta: number) {
    const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
    await patch({ pvCurrent: next })
  }

  async function adjustEndurance(delta: number) {
    const next = Math.max(0, Math.min(sheet.value.enduranceMax, sheet.value.enduranceCurrent + delta))
    await patch({ enduranceCurrent: next })
  }

  async function shortRest() {
    await patch({ enduranceCurrent: sheet.value.enduranceMax })
  }

  async function longRest() {
    await patch({ pvCurrent: sheet.value.pvMax, enduranceCurrent: sheet.value.enduranceMax })
  }

  async function adjustResistance(delta: number) {
    const next = Math.max(0, sheet.value.resistance + delta)
    await patch({ resistance: next })
  }

  return { adjustPv, adjustEndurance, adjustResistance, shortRest, longRest }
}
