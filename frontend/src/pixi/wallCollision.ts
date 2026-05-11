import type { WallDto } from 'src/interfaces/api/map/wallDto';

function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const rx = bx - ax, ry = by - ay;
  const sx = dx - cx, sy = dy - cy;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-10) return false;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / denom;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function isBlockingWall(wall: WallDto): boolean {
  if (wall.type === 'solid' || wall.type === 'invisible') return true;
  if(wall.type==="window") return true;
  if (wall.type === 'door') return !wall.isDoorOpen;
  return false; // window: blocks vision, not movement
}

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
      if (segmentsIntersect(oldX + ox, oldY + oy, newX + ox, newY + oy, wall.x1, wall.y1, wall.x2, wall.y2)) {
        return true;
      }
    }
  }
  return false;
}
