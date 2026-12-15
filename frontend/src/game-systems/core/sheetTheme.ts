/**
 * Look of a character sheet: CSS variables (`--sh-*`) set on the sheet's wrapper (`SheetBody`), the
 * same in the game and on the Characters page. Every sheet styles its chrome with them (cards, lines,
 * text, accent, title font); colours that carry a meaning (HP red, mana violet, water blue…) stay its own.
 *
 * A game system may give its own theme when it registers (`theme` in `GameSystemFrontend`): only the
 * keys it sets change, the rest keeps the "Le Seuil" night and gold.
 */
export interface SheetTheme {
  /** Main accent: active tab, selected card, buttons, bars of the sheet itself. */
  accent?: string;
  /** Text on the accent (a gold button: dark text). */
  accentInk?: string;
  /** Background of a card / a block inside the sheet. */
  surface?: string;
  /** A raised element (input, chip, hovered card). */
  surfaceRaised?: string;
  /** Thin lines and card borders. */
  line?: string;
  ink?: string;
  inkMuted?: string;
  inkFaint?: string;
  /** Section titles and big numbers. */
  titleFont?: string;
  font?: string;
}

export const SHEET_THEME: Required<SheetTheme> = {
  accent: '#FDC800',
  accentInk: '#111827',
  surface: 'rgba(4, 8, 15, 0.45)',
  surfaceRaised: '#10214A',
  line: 'rgba(255, 255, 255, 0.08)',
  ink: '#F3F5FA',
  inkMuted: '#AEB9D3',
  inkFaint: 'rgba(174, 185, 211, 0.62)',
  titleFont: "'New Rocker', Georgia, serif",
  font: "'IBM Plex Mono', ui-monospace, monospace",
};

const VAR: Record<keyof SheetTheme, string> = {
  accent: '--sh-accent',
  accentInk: '--sh-accent-ink',
  surface: '--sh-surface',
  surfaceRaised: '--sh-surface-raised',
  line: '--sh-line',
  ink: '--sh-ink',
  inkMuted: '--sh-ink-muted',
  inkFaint: '--sh-ink-faint',
  titleFont: '--sh-title-font',
  font: '--sh-font',
};

/** CSS variables of a sheet: the default look, with the system's own keys over it. Quasar's `primary` follows the accent. */
export function sheetThemeVars(theme?: SheetTheme): Record<string, string> {
  const merged = { ...SHEET_THEME, ...theme };
  const vars: Record<string, string> = {};
  for (const key of Object.keys(VAR) as (keyof SheetTheme)[]) vars[VAR[key]] = merged[key];
  vars['--q-primary'] = merged.accent;
  return vars;
}
