import type { SheetSummary } from '../sheetSummary'

export interface IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number
  getInitiativeDie?(): number
  getHp(sheetData: string): { current: number; max: number }
  getDefense(sheetData: string): number
  getSummary(sheetData: string): SheetSummary
}
