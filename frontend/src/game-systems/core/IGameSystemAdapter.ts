import type { SheetSummary } from '../sheetSummary'

export interface IGameSystemAdapter {
  getInitiativeBonus(sheetData: string): number
  getInitiativeDie?(): number
  getHp(sheetData: string): { current: number; max: number }
  // Patch de fiche qui fixe les PV courants (les PV max sont dérivés côté serveur).
  getHpPatch(current: number): Record<string, unknown>
  getDefense(sheetData: string): number
  getSummary(sheetData: string): SheetSummary
}
