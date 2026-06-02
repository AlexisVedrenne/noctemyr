import type { CombatTarget } from '../combatTypes'
import type { SheetSummary } from '../sheetSummary'

export interface SheetComponentProps {
  characterId: number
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
