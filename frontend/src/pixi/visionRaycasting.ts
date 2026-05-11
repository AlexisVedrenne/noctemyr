import type { WallDto } from 'src/interfaces/api/map/wallDto';

export function blocksVision(wall: WallDto): boolean {
  if (wall.type === 'window') return false;
  if(wall.type ==="invisible") return false;
  if (wall.type === 'door' && wall.isDoorOpen) return false;
  return true;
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

  const isFull = endRad - startRad >= 2 * Math.PI - 1e-6;

  // Collect candidate angles from wall endpoints
  const rawAngles: number[] = [];
  for (const w of blocking) {
    for (const [wx, wy] of [[w.x1, w.y1], [w.x2, w.y2]] as [number, number][]) {
      const a = wrapAngle(Math.atan2(wy - cy, wx - cx));
      rawAngles.push(a - 0.0001, a, a + 0.0001);
    }
  }

  // Add regular angle samples so open areas render as a smooth circle (not a polygon).
  // One sample every ~2° keeps the arc visually round while staying cheap.
  const STEP = Math.PI / 90;
  const sweepStart = isFull ? -Math.PI : startRad;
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

  // Cast one ray per angle, find nearest blocking wall
  const castRay = (angle: number): { x: number; y: number } => {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let closest = maxRadius;
    for (const w of blocking) {
      const t = raySegmentT(cx, cy, dx, dy, w.x1, w.y1, w.x2, w.y2);
      if (t !== null && t < closest) closest = t;
    }
    return { x: cx + dx * closest, y: cy + dy * closest };
  };

  const polygon: { x: number; y: number }[] = [];
  if (!isFull) polygon.push({ x: cx, y: cy });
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
