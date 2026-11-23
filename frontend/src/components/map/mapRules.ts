// Field rules for maps and levels: the same limits as the server (MapService), so the GM
// is told before sending.

type Translate = (key: string, values?: Record<string, unknown>) => string;

export const MIN_GRID = 10;
export const MAX_GRID = 500;
export const MAX_STAGE_SIDE = 20000;
/** A level without an image gets this many cells (the server applies the same default). */
export const DEFAULT_CELLS = { wide: 30, high: 20 };

export function gridSizeRule(val: unknown, t: Translate): true | string {
  const n = Number(val);
  return (Number.isInteger(n) && n >= MIN_GRID && n <= MAX_GRID) || t('map.rules.gridSize', { min: MIN_GRID, max: MAX_GRID });
}

/** 0 is allowed when the level has no image yet (default size). */
export function stageSideRule(val: unknown, t: Translate, allowZero: boolean): true | string {
  const n = Number(val);
  if (allowZero && n === 0) return true;
  return (Number.isInteger(n) && n >= 1 && n <= MAX_STAGE_SIDE) || t('map.rules.stageSide', { max: MAX_STAGE_SIDE });
}

export function levelRule(val: unknown, takenLevels: number[], t: Translate): true | string {
  if (val === '' || val === null || val === undefined || !Number.isInteger(Number(val))) return t('map.stageForm.levelRequired');
  return !takenLevels.includes(Number(val)) || t('map.rules.levelTaken', { n: Number(val) });
}
