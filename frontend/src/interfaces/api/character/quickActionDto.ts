/** A shortcut of the player for a character in a campaign: an action of the sheet, or a free roll. */
export interface QuickActionDto {
  id: string;
  /** Key declared by the game system (game-systems/core/sheetActions.ts). */
  actionKey?: string | null;
  formula?: string | null;
  label: string;
}

/** The list is always saved whole: its order is the order of the bar. */
export type SaveQuickActionDto = Omit<QuickActionDto, 'id'>;
