/**
 * Reading a dice message of the chat (types 1 roll, 2 secret roll, 3 masked
 * notice): dice, natural 20 / 1 on a d20, success pools on d10 (Vestigia /
 * Les Cendres, with a "·R:n" resistance suffix on the label). Shared by the
 * chat and its notifications.
 */
export interface RollLike {
  diceFormula?: string | null | undefined;
  diceDetails?: string | null | undefined;
  diceTotal?: number | null | undefined;
  diceLabel?: string | null | undefined;
}

export function parseDice(json: string | null | undefined): number[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

/** A pool of d10 counted in successes (5 or more), not added up. */
export function isPoolRoll(formula: string | null | undefined): boolean {
  return /^\d+d10$/.test(formula ?? '');
}

/** "2d20kh1+5" → keep the 1 highest ("kh") or lowest ("kl"); null when every die counts. */
export function keepRule(formula: string | null | undefined): { mode: 'kh' | 'kl'; count: number } | null {
  const match = (formula ?? '').match(/^\d*d\d+(kh|kl)(\d+)/i);
  return match ? { mode: match[1]!.toLowerCase() as 'kh' | 'kl', count: parseInt(match[2]!, 10) } : null;
}

/** Indexes of the dice that count (all of them, or the kept ones of "kh" / "kl"). */
export function keptIndexes(m: RollLike): Set<number> {
  const dice = parseDice(m.diceDetails);
  const rule = keepRule(m.diceFormula);
  if (!rule) return new Set(dice.map((_, i) => i));
  const order = dice.map((d, i) => ({ d, i })).sort((a, b) => (rule.mode === 'kh' ? b.d - a.d : a.d - b.d) || a.i - b.i);
  return new Set(order.slice(0, rule.count).map((x) => x.i));
}

/** The d20 that counts: one d20, or the kept one of Advantage / Disadvantage (2d20kh1 / 2d20kl1). */
export function keptD20(m: RollLike): number | null {
  // Rolling under a value: a 20 is a failure, not a critical.
  if (rollTarget(m.diceLabel) != null) return null;
  const dice = parseDice(m.diceDetails);
  if (m.diceFormula?.startsWith('1d20')) return dice.length === 1 ? dice[0]! : null;
  const rule = keepRule(m.diceFormula);
  if (!/^\d+d20/.test(m.diceFormula ?? '') || rule?.count !== 1) return null;
  const kept = [...keptIndexes(m)][0];
  return kept === undefined ? null : dice[kept]!;
}
const singleD20 = keptD20;
export const isCrit = (m: RollLike) => singleD20(m) === 20;
export const isFumble = (m: RollLike) => singleD20(m) === 1;

/** Label without its resistance ("·R:n") or target ("·S:n") suffix. */
export function rollLabel(label: string | null | undefined): string {
  return (label ?? '').replace(/·(R:\d+|S:-?\d+)$/, '');
}

/** Target of a roll under a value ("·S:45" on the label, generic system); null for any other roll. */
export function rollTarget(label: string | null | undefined): number | null {
  const match = (label ?? '').match(/·S:(-?\d+)$/);
  return match ? parseInt(match[1]!, 10) : null;
}

/** Roll under a value: true = success (total ≤ target), false = failure, null = not such a roll. */
export function rollUnder(m: RollLike): boolean | null {
  const target = rollTarget(m.diceLabel);
  if (target == null || m.diceTotal == null) return null;
  return m.diceTotal <= target;
}
export function rollResistance(label: string | null | undefined): number {
  const match = (label ?? '').match(/·R:(\d+)$/);
  return match ? parseInt(match[1]!, 10) : 0;
}

export const countSuccesses = (dice: number[]) => dice.filter((d) => d >= 5).length;

/** Fixed part of the total ("1d20+5" rolled 20 → +5), 0 when there is none. */
export function rollModifier(m: RollLike): number {
  if (m.diceTotal == null || isPoolRoll(m.diceFormula)) return 0;
  const kept = keptIndexes(m);
  return m.diceTotal - parseDice(m.diceDetails).reduce((a, d, i) => (kept.has(i) ? a + d : a), 0);
}

/** The big number of a roll: total, or effective successes of a pool. */
export function rollResult(m: RollLike): number | null {
  if (isPoolRoll(m.diceFormula)) {
    return Math.max(0, countSuccesses(parseDice(m.diceDetails)) - rollResistance(m.diceLabel));
  }
  return m.diceTotal ?? null;
}
