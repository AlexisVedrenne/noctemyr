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

// Liang-Barsky segment clip against a shrunk AABB interior.
// Returns true if the segment has a positive-length intersection with the interior.
function segmentIntersectsAABBInterior(
  wx1: number, wy1: number, wx2: number, wy2: number,
  left: number, right: number, top: number, bottom: number,
): boolean {
  if (wx1 > right && wx2 > right) return false;
  if (wx1 < left && wx2 < left) return false;
  if (wy1 > bottom && wy2 > bottom) return false;
  if (wy1 < top && wy2 < top) return false;
  const dx = wx2 - wx1, dy = wy2 - wy1;
  let t0 = 0, t1 = 1;
  const checks: [number, number][] = [
    [-dx, wx1 - left],
    [dx, right - wx1],
    [-dy, wy1 - top],
    [dy, bottom - wy1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-10) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 >= t1) return false;
  }
  return true;
}

/**
 * Share of the token's smaller side left out of wall collisions, on each side. Movement only: vision,
 * light and fog keep the whole token. 0 = the whole box collides, 0.5 = its centre only (Foundry-like).
 * With a margin, a token pressed against a wall overlaps it a little, and small wall ends, corners
 * and hand-drawn tracing no longer catch it.
 */
export const COLLISION_INSET_RATIO = 0.45;

/** The part of the token that collides with walls: its box shrunk by the margin above. */
function collisionBox(x: number, y: number, wCells: number, hCells: number, gridSize: number) {
  const w = wCells * gridSize, h = hCells * gridSize;
  const m = Math.min(w, h) * COLLISION_INSET_RATIO;
  return { m, x: x + m, y: y + m, w: Math.max(0, w - 2 * m), h: Math.max(0, h - 2 * m) };
}

/**
 * True if any blocking wall passes through the interior of the token's collision box.
 * Used to validate that a clamped position doesn't land the token inside a wall.
 * maxClipPx: how many px into the box is still considered "touching the edge" (not interior).
 * `except`: walls the token already straddled where it started (a door closed on it, a wall drawn
 * over it): it may move along them or leave them, the crossing rules below stop it going through.
 */
export function wallsInteriorIntersectAABB(
  x: number, y: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
  maxClipPx = TOUCH_PX,
  except?: ReadonlySet<WallDto>,
): boolean {
  return wallsInsideAABB(x, y, wCells, hCells, gridSize, walls, maxClipPx).some((wall) => !except?.has(wall));
}

/** The blocking walls passing through the interior of the token's collision box (see above). */
export function wallsInsideAABB(
  x: number, y: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
  maxClipPx = TOUCH_PX,
): WallDto[] {
  const box = collisionBox(x, y, wCells, hCells, gridSize);
  const eps = Math.max(TOUCH_PX, maxClipPx);
  const left = box.x + eps, right = box.x + box.w - eps;
  const top = box.y + eps, bottom = box.y + box.h - eps;
  if (right <= left || bottom <= top) return [];
  return walls.filter((wall) => isBlockingWall(wall)
    && segmentIntersectsAABBInterior(wall.x1, wall.y1, wall.x2, wall.y2, left, right, top, bottom));
}

/** Signed distance (px) from (x, y) to the wall's line: the sign tells the side. */
function signedDistToWall(wall: WallDto, x: number, y: number): number {
  const wx = wall.x2 - wall.x1, wy = wall.y2 - wall.y1;
  const len = Math.hypot(wx, wy);
  if (len < 1e-10) return 0;
  return (wx * (y - wall.y1) - wy * (x - wall.x1)) / len;
}

/** Distance (px) from (x, y) to the wall itself (its segment, not its endless line). */
function distToWall(wall: WallDto, x: number, y: number): number {
  const wx = wall.x2 - wall.x1, wy = wall.y2 - wall.y1;
  const lenSq = wx * wx + wy * wy;
  const t = lenSq < 1e-10 ? 0 : Math.max(0, Math.min(1, ((x - wall.x1) * wx + (y - wall.y1) * wy) / lenSq));
  return Math.hypot(x - (wall.x1 + t * wx), y - (wall.y1 + t * wy));
}

/** Centre this close to a wall (px): the token straddles it (e.g. a door closed on it). */
const STRADDLE_PX = 1;

/** Up to this depth (px) a token's border only touches a wall; beyond, the wall passes through it. */
const TOUCH_PX = 1.5;

/**
 * Does this point stay within TOUCH_PX of the wall's line from start to end of the move? Then it only
 * slides along the wall: hand-drawn walls are never quite straight, and a corner resting on one
 * passes from one side of the line to the other while moving along it.
 */
function grazesWall(wall: WallDto, px: number, py: number, dx: number, dy: number): boolean {
  return Math.abs(signedDistToWall(wall, px, py)) <= TOUCH_PX
    && Math.abs(signedDistToWall(wall, px + dx, py + dy)) <= TOUCH_PX;
}

/** Does the wall already pass through this box (more than touching its border)? */
function wallThroughBox(wall: WallDto, x: number, y: number, w: number, h: number): boolean {
  const e = TOUCH_PX;
  if (w <= 2 * e || h <= 2 * e) return false;
  return segmentIntersectsAABBInterior(wall.x1, wall.y1, wall.x2, wall.y2, x + e, x + w - e, y + e, y + h - e);
}

/**
 * A wall already passing through the token (a door closed on it, a wall drawn over it, a wall off the
 * grid): the token may move along it or away from it, never deeper. Refused when the centre crosses the
 * wall or gets clearly closer to it (distance to the wall itself, not its endless line: a wall ending
 * near the token must not stop it from leaving; a little give for hand-drawn walls). A token whose
 * centre is on the wall straddles it and may leave on either side.
 */
function movesDeeperIntoWall(wall: WallDto, oldCx: number, oldCy: number, newCx: number, newCy: number): boolean {
  const before = distToWall(wall, oldCx, oldCy);
  if (before < STRADDLE_PX) return false;
  const mx = newCx - oldCx, my = newCy - oldCy;
  const t = raySegT(oldCx, oldCy, mx, my, wall.x1, wall.y1, wall.x2, wall.y2);
  if (t !== null && t <= 1) return true;
  const after = distToWall(wall, newCx, newCy);
  return after < before - Math.max(TOUCH_PX, 0.05 * Math.hypot(mx, my));
}

/**
 * True when the move takes the token deeper into a wall that already passes through it, measured
 * from where the token really is (not its grid cell).
 */
export function movesDeeperIntoAnyWall(
  oldX: number, oldY: number,
  newX: number, newY: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
): boolean {
  const box = collisionBox(oldX, oldY, wCells, hCells, gridSize);
  const dx = newX - oldX, dy = newY - oldY;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  return walls.some((wall) => isBlockingWall(wall) && wallThroughBox(wall, box.x, box.y, box.w, box.h)
    && movesDeeperIntoWall(wall, cx, cy, cx + dx, cy + dy));
}

function isBlockingWall(wall: WallDto): boolean {
  if (wall.type === 'solid' || wall.type === 'invisible') return true;
  if (wall.type === 'door' || wall.type === 'window') return !wall.isDoorOpen;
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
  const box = collisionBox(oldX, oldY, wCells, hCells, gridSize);
  return boxMovementBlocked(box.x, box.y, box.x + newX - oldX, box.y + newY - oldY, box.w, box.h, walls);
}

/** tokenMovementBlocked on the collision box (top-left corner, size in px). */
function boxMovementBlocked(
  oldX: number, oldY: number,
  newX: number, newY: number,
  w: number, h: number,
  walls: WallDto[],
): boolean {
  const offsets: [number, number][] = [[0, 0], [w, 0], [0, h], [w, h]];
  const moveX = newX - oldX, moveY = newY - oldY;
  const moveLen = Math.hypot(moveX, moveY);

  for (const wall of walls) {
    if (!isBlockingWall(wall)) continue;

    // Wall already through the token: along it or away from it only (see movesDeeperIntoWall).
    if (wallThroughBox(wall, oldX, oldY, w, h)) {
      if (movesDeeperIntoWall(wall, oldX + w / 2, oldY + h / 2, newX + w / 2, newY + h / 2)) return true;
      continue;
    }

    // A corner crossing the wall within TOUCH_PX of its start only touched it (a token resting
    // against a slanted door is a hair past it at one end): moving away must stay possible. A corner
    // that stays within TOUCH_PX of the wall's line all along only grazes it (sliding along a
    // hand-drawn wall, never quite straight). Moving into the wall is still caught by the centre path.
    for (const [ox, oy] of offsets) {
      if (grazesWall(wall, oldX + ox, oldY + oy, moveX, moveY)) continue;
      const t = raySegT(oldX + ox, oldY + oy, moveX, moveY, wall.x1, wall.y1, wall.x2, wall.y2);
      if (t !== null && t < 1 - 1e-6 && t * moveLen > TOUCH_PX) return true;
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
 * Collisions use the token's collision box (see COLLISION_INSET_RATIO).
 */
export function clampMovementToWall(
  oldX: number, oldY: number,
  newX: number, newY: number,
  wCells: number, hCells: number,
  gridSize: number,
  walls: WallDto[],
): { x: number; y: number } {
  if (oldX === newX && oldY === newY) return { x: oldX, y: oldY };
  const box = collisionBox(oldX, oldY, wCells, hCells, gridSize);
  const r = clampBoxToWall(box.x, box.y, box.x + newX - oldX, box.y + newY - oldY, box.w, box.h, walls);
  return { x: r.x - box.m, y: r.y - box.m };
}

/** clampMovementToWall on the collision box (top-left corner, size in px). */
function clampBoxToWall(
  oldX: number, oldY: number,
  newX: number, newY: number,
  w: number, h: number,
  walls: WallDto[],
): { x: number; y: number } {
  const dx = newX - oldX;
  const dy = newY - oldY;
  if (dx === 0 && dy === 0) return { x: oldX, y: oldY };

  // Sample points on the bounding box: 4 corners + 4 edge midpoints + center.
  const pts: [number, number][] = [
    [0, 0], [w, 0], [0, h], [w, h],
    [w / 2, 0], [w / 2, h], [0, h / 2], [w, h / 2],
    [w / 2, h / 2],
  ];

  // t is a fraction of (dx, dy): 0 = oldPos, 1 = newPos.
  // Skip collisions within TOUCH_PX of the start: the border only touched the wall.
  const moveLen = Math.sqrt(dx * dx + dy * dy);
  const OVERLAP_PX = TOUCH_PX;
  let minT = 1.0;

  // Walls already through the token: it may move along or away from them, never deeper; they are
  // then left out of the checks below (every ray would cross them).
  const through = new Set<WallDto>();
  for (const wall of walls) {
    if (!isBlockingWall(wall) || !wallThroughBox(wall, oldX, oldY, w, h)) continue;
    if (movesDeeperIntoWall(wall, oldX + w / 2, oldY + h / 2, newX + w / 2, newY + h / 2)) return { x: oldX, y: oldY };
    through.add(wall);
  }

  // Pre-check: handle sample points that start EXACTLY ON a blocking wall (t=0 → null in
  // raySegT). Example: right edge flush with wall at x=150, moving right. The right-edge ray
  // gives t=0 (ignored), while the left-edge ray gives t=0.5, incorrectly placing the token
  // with its LEFT edge at the wall and RIGHT edge past it.
  // Fix: detect samples on-wall + movement INTO the wall → block (minT=0).
  // sin(~6°) threshold allows nearly-parallel sliding without false positives.
  const SNAP_EPS = 2.0;
  const MIN_PERP_SIN_SQ = 0.01; // sin²(~6°)
  const movLenSq = dx * dx + dy * dy;
  if (movLenSq > 1e-10) {
    const cx = oldX + w / 2, cy = oldY + h / 2;
    preCheck:
    for (const wall of walls) {
      if (!isBlockingWall(wall) || through.has(wall)) continue;
      const wx = wall.x2 - wall.x1, wy = wall.y2 - wall.y1;
      const wallLenSq = wx * wx + wy * wy;
      if (wallLenSq < 1e-10) continue;
      for (const [ox, oy] of pts) {
        const px = oldX + ox, py = oldY + oy;
        const tProj = ((px - wall.x1) * wx + (py - wall.y1) * wy) / wallLenSq;
        if (tProj < -1e-4 || tProj > 1 + 1e-4) continue;
        const closestX = wall.x1 + tProj * wx;
        const closestY = wall.y1 + tProj * wy;
        if ((px - closestX) ** 2 + (py - closestY) ** 2 > SNAP_EPS * SNAP_EPS) continue;
        // Sample is on the wall. Compute sine² of angle between movement and wall direction.
        const movPerp = dx * wy - dy * wx;
        const perpSinSq = (movPerp * movPerp) / (movLenSq * wallLenSq);
        if (perpSinSq < MIN_PERP_SIN_SQ) continue; // nearly parallel to wall — allow sliding
        // Significant perpendicular component. Block if moving INTO the wall (center changes side).
        // sideCenter > 0 + movPerp > 0 → center on left, moving right through wall → block.
        const sideCenter = wx * (cy - wall.y1) - wy * (cx - wall.x1);
        if (sideCenter * movPerp > 1e-6) {
          minT = 0;
          break preCheck;
        }
      }
    }
  }

  if (minT === 0) return { x: oldX, y: oldY };

  for (const wall of walls) {
    if (!isBlockingWall(wall) || through.has(wall)) continue;
    for (const [ox, oy] of pts) {
      if (grazesWall(wall, oldX + ox, oldY + oy, dx, dy)) continue;
      const t = raySegT(oldX + ox, oldY + oy, dx, dy, wall.x1, wall.y1, wall.x2, wall.y2);
      if (t === null || t > 1 + 1e-6) continue;
      if (moveLen > 0 && t * moveLen < OVERLAP_PX) continue;
      minT = Math.min(minT, t);
    }
  }

  if (minT >= 1.0 - 1e-6) return { x: newX, y: newY };

  // No Math.round: exact float position prevents overshooting sub-pixel walls.
  return {
    x: oldX + dx * minT,
    y: oldY + dy * minT,
  };
}
