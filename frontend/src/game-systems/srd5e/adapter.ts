import type { IGameSystemAdapter } from '../core/IGameSystemAdapter'
import type { SheetSummary } from '../sheetSummary'
import { parseSheet } from './types'

/** Same rules as the server (Srd5eGameSystem): initiative = Dex + bonus − 2 per Exhaustion level, defense = AC. */
class Srd5eAdapter implements IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number {
    return parseSheet(sheetData).initiative
  }

  getHp(sheetData: string): { current: number; max: number } {
    const s = parseSheet(sheetData)
    return { current: s.pvCurrent, max: s.pvMax }
  }

  getHpPatch(current: number): Record<string, unknown> {
    return { pvCurrent: current }
  }

  getDefense(sheetData: string): number {
    return parseSheet(sheetData).ac
  }

  getSummary(sheetData: string): SheetSummary {
    const s = parseSheet(sheetData)
    return { resources: [{ key: 'hp', current: s.pvCurrent, max: s.pvMax, color: 'hp' }] }
  }
}

export const srd5eAdapter = new Srd5eAdapter()
