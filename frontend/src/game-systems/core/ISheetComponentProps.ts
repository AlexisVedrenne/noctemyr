import type { CombatTarget } from '../combatTypes'
import type { SheetSummary } from '../sheetSummary'

export interface SheetComponentProps {
  characterId: number
  // Token dont on affiche la fiche (null = fiche du perso, ex. depuis la liste des acteurs).
  tokenId?: string | null | undefined
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId: string | null | undefined
  authorId: number
  compact: boolean
  inCombat: boolean
  target: CombatTarget | null
}

export interface SheetComponentEmits {
  (event: 'updated', patchJson: string): void
  (event: 'summary', summary: SheetSummary): void
}
