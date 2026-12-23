import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { cellsToPx } from 'src/pixi/lightUnits';

/**
 * Walls that stop sight, fog clearing and light. Windows and invisible walls never do
 * (an invisible wall only stops tokens: see wallCollision.ts); a door only when closed.
 */
export function blocksVision(wall: WallDto): boolean {
  if (wall.type === 'window' || wall.type === 'invisible') return false;
  if (wall.type === 'door') return !wall.isDoorOpen;
  return true; // solid
}

/**
 * Whether a point is seen by at least one of the viewer tokens (vision range, walls in between).
 * No viewer with a vision set up = no restriction (everything counts as seen).
 */
export function isPointSeenBy(
  x: number, y: number,
  viewerTokens: TokenDto[],
  walls: WallDto[],
  gridSize: number,
): boolean {
  const viewers = viewerTokens.filter((t) => t.character?.visionEnabled && (t.character.visionRangeMeters ?? 0) > 0);
  if (viewers.length === 0) return true;
  const half = gridSize / 2;
  return viewers.some((v) => {
    const vx = v.positionX + half;
    const vy = v.positionY + half;
    const range = cellsToPx(v.character?.visionRangeMeters, gridSize);
    return Math.hypot(x - vx, y - vy) <= range && !isVisionOccluded(vx, vy, x, y, walls);
  });
}

// Ray (px,py)+t*(dx,dy) vs segment (ax,ay)→(bx,by). Returns t or null.
function raySegmentT(
  px: number, py: number, dx: number, dy: number,
  ax: number, ay: number, bx: number, by: number,
): number | null {
  const ex = bx - ax;
  const ey = by - ay;
  const det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-10) return null;
  const fx = ax - px;
  const fy = ay - py;
  const t = (fx * ey - fy * ex) / det;
  const u = (fx * dy - fy * dx) / det;
  if (t < 1e-10 || u < 0 || u > 1) return null;
  return t;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

// True if any point on wall segment w is within radius r of (cx, cy).
// Walls fully outside the vision circle cannot block any ray that stops at maxRadius.
export function wallIntersectsCircle(cx: number, cy: number, r: number, w: WallDto): boolean {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const len2 = dx * dx + dy * dy;
  let nearX: number, nearY: number;
  if (len2 < 1e-10) {
    nearX = w.x1; nearY = w.y1;
  } else {
    const t = Math.max(0, Math.min(1, ((cx - w.x1) * dx + (cy - w.y1) * dy) / len2));
    nearX = w.x1 + t * dx;
    nearY = w.y1 + t * dy;
  }
  // Small margin (+1px) for walls tangent to the vision boundary.
  const rr = r + 1;
  return (nearX - cx) * (nearX - cx) + (nearY - cy) * (nearY - cy) <= rr * rr;
}

// Safe vertex budget under Pixi earcut limit (~196). Regular samples adjust
// dynamically so total (wall endpoint angles + regular) stays under this cap.
const VERTEX_BUDGET = 140;

/**
 * Compute a visibility polygon from (cx,cy) within the cone [startRad,endRad]
 * and up to maxRadius, clipped against blocking walls.
 * Returns [] when no blocking walls are present (caller falls back to circle).
 */
export function computeVisionPolygon(
  cx: number, cy: number,
  maxRadius: number,
  startRad: number, endRad: number,
  walls: WallDto[],
): { x: number; y: number }[] {
  const blocking = walls.filter(blocksVision);
  if (blocking.length === 0) return [];

  // Only walls intersecting the vision circle can block rays within maxRadius.
  // Excluding distant walls reduces both vertex count and raycasting cost.
  const nearby = blocking.filter(w => wallIntersectsCircle(cx, cy, maxRadius, w));
  if (nearby.length === 0) return [];

  const isFull = endRad - startRad >= 2 * Math.PI - 1e-6;

  // Collect candidate angles from nearby wall endpoints
  const rawAngles: number[] = [];
  for (const w of nearby) {
    for (const [wx, wy] of [[w.x1, w.y1], [w.x2, w.y2]] as [number, number][]) {
      const a = wrapAngle(Math.atan2(wy - cy, wx - cx));
      rawAngles.push(a - 0.0001, a, a + 0.0001);
    }
  }

  // Dynamic regular sample count: keep total vertices under VERTEX_BUDGET.
  // Floor at 36 (10° steps) so open areas remain visually smooth.
  const wallAnglesEst = nearby.length * 6;
  const regularCount = Math.max(36, VERTEX_BUDGET - wallAnglesEst);
  const STEP = (2 * Math.PI) / regularCount;

  const sweepStart = isFull ? -Math.PI + 1e-10 : startRad;
  const sweepEnd = isFull ? Math.PI : endRad;
  for (let a = sweepStart; a < sweepEnd; a += STEP) rawAngles.push(a);
  rawAngles.push(sweepEnd);

  // Normalize, filter to cone, deduplicate
  const seen = new Set<number>();
  const angles: number[] = [];
  for (let a of rawAngles) {
    a = wrapAngle(a);
    if (!isFull && (a < startRad - 1e-6 || a > endRad + 1e-6)) continue;
    const key = Math.round(a * 100000);
    if (!seen.has(key)) {
      seen.add(key);
      angles.push(a);
    }
  }
  angles.sort((a, b) => a - b);

  // Cast one ray per angle against nearby walls only
  const castRay = (angle: number): { x: number; y: number } => {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let closest = maxRadius;
    for (const w of nearby) {
      const t = raySegmentT(cx, cy, dx, dy, w.x1, w.y1, w.x2, w.y2);
      if (t !== null && t < closest) closest = t;
    }
    return { x: cx + dx * closest, y: cy + dy * closest };
  };

  const polygon: { x: number; y: number }[] = [];
  for (const a of angles) polygon.push(castRay(a));
  return polygon;
}

/**
 * Returns true if a blocking wall occludes the line from (vx,vy) to (tx,ty).
 */
export function isVisionOccluded(
  vx: number, vy: number,
  tx: number, ty: number,
  walls: WallDto[],
): boolean {
  const dx = tx - vx;
  const dy = ty - vy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 1e-6) return false;
  const ndx = dx / dist;
  const ndy = dy / dist;
  for (const w of walls) {
    if (!blocksVision(w)) continue;
    const t = raySegmentT(vx, vy, ndx, ndy, w.x1, w.y1, w.x2, w.y2);
    if (t !== null && t < dist - 1) return true;
  }
  return false;
}
