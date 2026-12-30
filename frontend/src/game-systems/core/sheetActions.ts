import type { CombatTarget } from '../combatTypes'

/**
 * Shortcuts of the game bar. A game system makes its rolls available in two steps:
 *
 * 1. `actions.ts` in its folder exports `useSheetActions` (listed as `actions` when the system registers): the
 *    list of what the sheet can do, each with a stable `key` and the function its button already calls. The app
 *    runs it with the sheet closed, on the sheet up to date.
 * 2. On the sheet, `data-shortcut="<key>"` on the button (or its card): right click, or a long press, pins it.
 *
 * The app does the rest: bar, keys, order, saving. A system without actions still has the free rolls.
 */
export interface SheetAction {
  /** Saved with the shortcut: never translated, never reused for something else ("attack.melee"). */
  key: string
  /** In the language of the app. */
  label: string
  /** Heading of the list where the player picks ("Spells"). */
  group: string
  icon: string
  /** Short detail: the formula, the cost. */
  hint?: string
  /** Known but not possible now (no mana left): greyed in the bar. */
  disabled?: boolean
  /** `e`: the click or the key, for a system that reads Shift or Ctrl (Advantage). */
  run: (e?: MouseEvent | KeyboardEvent) => Promise<unknown> | void
}

/** Same props as the sheet, without its display. */
export interface SheetActionsProps {
  characterId: string
  tokenId: string | null
  inCombat: boolean
  target: CombatTarget | null
  sheetData: string | null | undefined
  canEdit: boolean
  campaignId: string | null
  authorId: string
}

/** Called in a setup, with reactive props. The returned function is read again when what it reads changes. */
export type UseSheetActions = (props: SheetActionsProps) => () => SheetAction[]

/** Attribute that links a button of the sheet to its action. */
export const SHORTCUT_ATTRIBUTE = 'data-shortcut'
