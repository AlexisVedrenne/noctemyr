import type { WallDto } from 'src/interfaces/api/map/wallDto';

// Strict intersection: t ∈ (0, 1) exclusive.
// Allows a corner to START or END exactly on the wall (touching = ok),
// but blocks if it CROSSES through the wall during movement.
function segmentsIntersectStrict(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const rx = bx - ax, ry = by - ay;
  const sx = dx - cx, sy = dy - cy;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-10) return false;
  const fx = cx - ax, fy = cy - ay;
  const t = (fx * sy - fy * sx) / denom;
  const u = (fx * ry - fy * rx) / denom;
  return t > 1e-6 && t < 1 - 1e-6 && u >= 0 && u <= 1;
}

// Ray (px,py) + t*(dx,dy) vs segment. Returns t > 0 or null.
// dx,dy is the full movement vector (not normalized): t ∈ (0,1] means within the move.
function raySegT(
  px: number, py: number, dx: number, dy: number,
  ax: number, ay: number, bx: number, by: number,
): number | null {
  const ex = bx - ax, ey = by - ay;
  const det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-10) return null;
  const fx = ax - px, fy = ay - py;
  const t = (fx * ey - fy * ex) / det;
  const u = (fx * dy - fy * dx) / det;
  if (t <= 1e-10 || u < 0 || u > 1) return null;
  return t;
}

function isBlockingWall(wall: WallDto): boolean {
  if (wall.type === 'solid' || wall.type === 'invisible') return true;
  if (wall.type === 'window') return true;
  if (wall.type === 'door') return !wall.isDoorOpen;
  return false;
}

// Used by keyboard movement: simple boolean block check (stays on grid).
export function tokenMovementBlocked(
  oldX: number, oldY: number,
  newX: number, newY: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
): boolean {
  if (oldX === newX && oldY === newY) return false;
  const w = wCells * gridSize;
  const h = hCells * gridSize;

  const offsets: [number, number][] = [[0, 0], [w, 0], [0, h], [w, h]];

  for (const wall of walls) {
    if (!isBlockingWall(wall)) continue;

    for (const [ox, oy] of offsets) {
      if (segmentsIntersectStrict(
        oldX + ox, oldY + oy, newX + ox, newY + oy,
        wall.x1, wall.y1, wall.x2, wall.y2,
      )) return true;
    }

    // Center path: catches the case where a corner starts exactly ON the wall (t=0)
    // but the token is moving THROUGH the wall.
    if (segmentsIntersectStrict(
      oldX + w / 2, oldY + h / 2,
      newX + w / 2, newY + h / 2,
      wall.x1, wall.y1, wall.x2, wall.y2,
    )) return true;
  }

  return false;
}

/**
 * Used by drag: returns the furthest valid position the token can reach toward
 * (newX, newY), sliding flush against blocking walls instead of staying one
 * grid-cell away. The result may be sub-grid when a wall sits between grid lines.
 */
export function clampMovementToWall(
  oldX: number, oldY: number,
  newX: number, newY: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
): { x: number; y: number } {
  const dx = newX - oldX;
  const dy = newY - oldY;
  if (dx === 0 && dy === 0) return { x: oldX, y: oldY };

  const w = wCells * gridSize;
  const h = hCells * gridSize;

  // Sample points on the bounding box: 4 corners + 4 edge midpoints + center.
  const pts: [number, number][] = [
    [0, 0], [w, 0], [0, h], [w, h],
    [w / 2, 0], [w / 2, h], [0, h / 2], [w, h / 2],
    [w / 2, h / 2],
  ];

  // t is a fraction of (dx, dy): 0 = oldPos, 1 = newPos.
  let minT = 1.0;

  for (const wall of walls) {
    if (!isBlockingWall(wall)) continue;
    for (const [ox, oy] of pts) {
      const t = raySegT(oldX + ox, oldY + oy, dx, dy, wall.x1, wall.y1, wall.x2, wall.y2);
      if (t !== null && t <= 1 + 1e-6) minT = Math.min(minT, t);
    }
  }

  if (minT >= 1.0 - 1e-6) return { x: newX, y: newY };

  // Stop 1 px before the wall to avoid exact-overlap artifacts.
  const len = Math.sqrt(dx * dx + dy * dy);
  const safeT = Math.max(0, minT - 1 / len);
  return {
    x: Math.round(oldX + dx * safeT),
    y: Math.round(oldY + dy * safeT),
  };
}
