import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../sheetSummary'
import { parseSheet } from './types'

class LesCendresAdapter implements IGameSystemAdapter {
  getInitiativeDie(): number { return 6 }

  getInitiativeBonus(sheetData: string): number {
    return parseSheet(sheetData).instinct
  }

  getHp(sheetData: string): { current: number; max: number } {
    const s = parseSheet(sheetData)
    return { current: s.pvCurrent, max: s.pvMax }
  }

  getHpPatch(current: number): Record<string, unknown> {
    return { pvCurrent: current }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).defense
  }

  getSummary(sheetData: string): SheetSummary {
    const s = parseSheet(sheetData)
    return {
      resources: [
        { key: 'hp',          current: s.pvCurrent,  max: s.pvMax,  color: 'hp'      },
        { key: 'eau',         current: s.eau,         max: 5,        color: 'default' },
        { key: 'nourriture',  current: s.nourriture,  max: 5,        color: 'default' },
        { key: 'medecine',    current: s.medecine,    max: 3,        color: 'default' },
      ],
    }
  }

  getVfxEffects(): string[] {
    return ['les-cendres:radiation', 'les-cendres:mutation']
  }
}

export const lesCendresAdapter = new LesCendresAdapter()
