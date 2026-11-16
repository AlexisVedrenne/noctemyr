import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../sheetSummary'
import { parseSheet } from './types'

class VestigiaAdapter implements IGameSystemAdapter {
  // Initiative = 1d20 pure, pas de bonus stat dans Vestigia
  getInitiativeBonus(/* sheetData unused — Vestigia initiative = 1d20 pur */): number {
    return 0
  }

  getHp(sheetData: string): { current: number; max: number } {
    const s = parseSheet(sheetData)
    return { current: s.pvCurrent, max: s.pvMax }
  }

  getHpPatch(current: number): Record<string, unknown> {
    return { pvCurrent: current }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).resistance
  }

  getSummary(sheetData: string): SheetSummary {
    const s = parseSheet(sheetData)
    return {
      resources: [
        { key: 'hp',        current: s.pvCurrent,        max: s.pvMax,        color: 'hp'      },
        { key: 'endurance', current: s.enduranceCurrent, max: s.enduranceMax, color: 'default' },
      ],
    }
  }

  getVfxEffects(): string[] {
    return []
  }
}

export const vestigiaAdapter = new VestigiaAdapter()
