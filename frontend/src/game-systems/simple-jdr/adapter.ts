import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../sheetSummary'
import { parseSheet } from './types'

class SimpleJdrAdapter implements IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number {
    const sheet = parseSheet(sheetData)
    return sheet.agilite + (sheet.talent === 'agile' ? 2 : 0)
  }

  getHp(sheetData: string): { current: number; max: number } {
    const sheet = parseSheet(sheetData)
    return { current: sheet.pvCurrent, max: sheet.pvMax }
  }

  getHpPatch(current: number): Record<string, unknown> {
    return { pvCurrent: current }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).defense
  }

  getSummary(sheetData: string): SheetSummary {
    const sheet = parseSheet(sheetData)
    return {
      resources: [
        { key: 'hp',   current: sheet.pvCurrent,   max: sheet.pvMax,   color: 'hp'   },
        { key: 'mana', current: sheet.manaCurrent,  max: sheet.manaMax, color: 'mana' },
      ],
    }
  }
}

export const simpleJdrAdapter = new SimpleJdrAdapter()
