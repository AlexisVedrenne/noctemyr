import { injectSheet, type LesCendresSheetContext } from './sheetContext'

/** Hit points, supplies, fatigue, radiation and rests. `context`: given by the shortcuts, which run without the sheet. */
export function useCondition(context: LesCendresSheetContext = injectSheet()) {
  const { sheet, patch } = context

  async function adjustPv(delta: number) {
    const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
    await patch({ pvCurrent: next })
  }

  async function adjustResource(key: 'eau' | 'nourriture' | 'medecine', delta: number) {
    const max = key === 'medecine' ? 3 : 5
    const next = Math.max(0, Math.min(max, sheet.value[key] + delta))
    await patch({ [key]: next })
  }

  async function useMedicine() {
    const s = sheet.value
    if (s.medecine <= 0) return
    const healCap = Math.ceil(s.pvMax / 2)
    await patch({
      medecine:  s.medecine - 1,
      pvCurrent: Math.max(s.pvCurrent, Math.min(s.pvMax, healCap)),
      fatigue:   Math.max(0, s.fatigue - 3),
    })
  }

  async function adjustFatigue(delta: number) {
    const next = Math.max(0, Math.min(10, sheet.value.fatigue + delta))
    await patch({ fatigue: next })
  }

  async function adjustRadiation(delta: number) {
    const next = Math.max(0, Math.min(20, sheet.value.radiation + delta))
    await patch({ radiation: next })
  }

  async function shortRest() {
    const next = Math.max(0, sheet.value.fatigue - 2)
    await patch({ fatigue: next })
  }

  async function longRest() {
    const next = Math.max(0, sheet.value.fatigue - 5)
    await patch({ pvCurrent: sheet.value.pvMax, fatigue: next })
  }

  return { adjustPv, adjustResource, useMedicine, adjustFatigue, adjustRadiation, shortRest, longRest }
}
