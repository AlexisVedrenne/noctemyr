import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { isVisionOccluded } from './visionRaycasting';
import { cellsToPx } from './lightUnits';

const hasVision = (t: TokenDto) => !!t.character?.visionEnabled && (t.character.visionRangeMeters ?? 0) > 0;

/**
 * Ids of the tokens a player sees: `viewers` see with their vision, `owned` are always seen by their player.
 * **The server follows the same rules** (backend Services/Sight/SightRules.cs) to send only the tokens in sight:
 * change both together, tests/integration/sight.mjs compares them.
 */
export function tokensInSight(
  tokens: TokenDto[],
  viewers: TokenDto[],
  owned: TokenDto[],
  walls: WallDto[],
  gridSize: number,
): Set<string> {
  const half = gridSize / 2;
  const visible = new Set<string>([...viewers, ...owned].map((t) => t.id));

  // Half a cell of tolerance: "1 cell" includes the diagonal neighbours.
  const seenWithin = (tx: number, ty: number, rangePx: number, from: TokenDto[]) =>
    from.some((v) => {
      const vx = v.positionX + half;
      const vy = v.positionY + half;
      return Math.hypot(tx - vx, ty - vy) <= rangePx && !isVisionOccluded(vx, vy, tx, ty, walls);
    });

  const seeing = viewers.filter(hasVision);
  for (const target of tokens) {
    if (visible.has(target.id)) continue;
    const tx = target.positionX + half;
    const ty = target.positionY + half;

    // A lit token with a light visibility range is seen only from that close (walls block),
    // whatever the viewers' vision: "visible at 1 cell" means hidden farther away.
    const cap = target.character?.lightEnabled ? (target.character.lightVisibilityRange ?? 0) * gridSize : 0;
    const seen = cap > 0
      ? seenWithin(tx, ty, cap + half, [...viewers, ...owned])
      // No viewer with a vision set: everything is seen.
      : seeing.length === 0 || seeing.some((v) => seenWithin(tx, ty, cellsToPx(v.character?.visionRangeMeters, gridSize), [v]));
    if (seen) visible.add(target.id);
  }
  return visible;
}
