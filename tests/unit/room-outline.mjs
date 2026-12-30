// Geometry of "a roof from a room" (frontend/src/composables/map/roomOutline.ts). No server, no database.
//
//   node tests/unit/room-outline.mjs        # from the repo root (Node 22.18+ reads TypeScript)
import { roomAround, inside } from '../../frontend/src/composables/map/roomOutline.ts';
import { CRYPT_WALLS, INN_WALLS, UPSTAIRS_WALLS } from '../../docs/demo/layout.mjs';

let failed = 0;
let count = 0;
const check = (name, ok, detail = '') => {
  count++;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${detail}`}`);
};

const GRID = 50;
const wall = (x1, y1, x2, y2, type = 'solid') => ({ x1, y1, x2, y2, type });
const box = (x1, y1, x2, y2) => [wall(x1, y1, x2, y1), wall(x2, y1, x2, y2), wall(x2, y2, x1, y2), wall(x1, y2, x1, y1)];
const room = (x, y, walls, max = 64) => roomAround({ x, y }, walls, GRID, max);
/** Same corners, whatever the first one and the direction. */
const same = (outline, corners) => {
  const key = (l) => l.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).sort().join(' ');
  return !!outline && key(outline.map((p) => [p.x, p.y])) === key(corners);
};
const area = (poly) => Math.abs(poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a.x * b.y - b.x * a.y; }, 0)) / 2;
const expect = (name, result, corners) => check(name, same(result.outline, corners), JSON.stringify(result));

const SQUARE = [[0, 0], [400, 0], [400, 300], [0, 300]];
expect('A simple room', room(100, 100, box(0, 0, 400, 300)), SQUARE);
expect('Walls drawn in any order and direction', room(100, 100, [wall(400, 300, 400, 0), wall(0, 0, 400, 0), wall(0, 300, 0, 0), wall(400, 300, 0, 300)]), SQUARE);
expect('A wall in several pieces, with a door and a window: only the corners', room(100, 100,
  [wall(0, 0, 150, 0), wall(150, 0, 200, 0, 'door'), wall(200, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 100, 300), wall(100, 300, 50, 300, 'window'), wall(50, 300, 0, 300), wall(0, 300, 0, 0)]), SQUARE);
expect('A room in an L', room(50, 350, [wall(0, 0, 400, 0), wall(400, 0, 400, 200), wall(400, 200, 200, 200), wall(200, 200, 200, 400), wall(200, 400, 0, 400), wall(0, 400, 0, 0)]),
  [[0, 0], [400, 0], [400, 200], [200, 200], [200, 400], [0, 400]]);

const two = [...box(0, 0, 600, 300), wall(250, 0, 250, 300)]; // the partition ends in the middle of the walls (T)
expect('Neighbours sharing a wall: left', room(100, 100, two), [[0, 0], [250, 0], [250, 300], [0, 300]]);
expect('Neighbours sharing a wall: right', room(500, 100, two), [[250, 0], [600, 0], [600, 300], [250, 300]]);
expect('Walls that cross and stick out', room(200, 150, [wall(-80, 0, 480, 0), wall(400, -60, 400, 360), wall(470, 300, -50, 300), wall(0, 350, 0, -40)]), SQUARE);

expect('A gap under a quarter of a cell is closed', room(100, 100, [wall(0, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 0, 300), wall(0, 290, 0, 0)]), SQUARE);
const nearly = room(100, 100, [wall(0, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 0, 300), wall(0, 300, 0, 160), wall(0, 152, 0, 0)]);
expect('A gap in the middle of a wall too', nearly, SQUARE);

const gap = room(100, 100, [wall(0, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 0, 300), wall(0, 300, 0, 200), wall(0, 120, 0, 0)]);
check('A real gap: no roof, its two ends given', gap.outline === null && gap.openEnds.length === 2
  && gap.openEnds.every((p) => p.x === 0 && (p.y === 200 || p.y === 120)), JSON.stringify(gap));
const twoRooms = room(100, 100, [wall(0, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 0, 300), wall(0, 300, 0, 200), wall(0, 120, 0, 0), wall(700, 0, 700, 100)]);
check('A real gap: the ends hidden behind a wall are left out', twoRooms.outline === null && twoRooms.openEnds.length === 2, JSON.stringify(twoRooms));
check('Outside of a closed room: nothing, no end to show', (() => { const r = room(900, 900, box(0, 0, 400, 300)); return r.outline === null && r.openEnds.length === 0; })());
check('No wall at all', room(10, 10, []).outline === null);

const invisible = room(100, 100, [wall(0, 0, 400, 0), wall(400, 0, 400, 300), wall(400, 300, 0, 300), wall(0, 300, 0, 0, 'invisible')]);
check('An invisible wall closes nothing', invisible.outline === null && invisible.openEnds.length === 2, JSON.stringify(invisible));
expect('An invisible wall across the room does not cut it', room(100, 100, [...box(0, 0, 400, 300), wall(200, 0, 200, 300, 'invisible')]), SQUARE);

expect('A pillar in the middle is covered', room(50, 50, [...box(0, 0, 400, 300), ...box(180, 130, 220, 170)]), SQUARE);
expect('A pillar joined to a wall by a partition too', room(50, 50, [...box(0, 0, 400, 300), ...box(180, 130, 220, 170), wall(200, 0, 200, 130)]), SQUARE);
expect('A pillar touching a wall by one corner too', room(50, 50, [...box(0, 0, 400, 300), wall(200, 0, 230, 40), wall(230, 40, 200, 80), wall(200, 80, 170, 40), wall(170, 40, 200, 0)]), SQUARE);
expect('A partition that stops in the room is ignored', room(100, 100, [...box(0, 0, 400, 300), wall(200, 0, 200, 180)]), SQUARE);
expect('A short slanted stub on a wall is ignored', room(100, 100, [...box(0, 0, 400, 300), wall(200, 0, 208, 7)]), SQUARE);
expect('A house in a yard: the yard, whole', room(50, 50, [...box(0, 0, 900, 900), ...box(300, 300, 600, 600)]), [[0, 0], [900, 0], [900, 900], [0, 900]]);
expect('A house in a yard: the house', room(450, 450, [...box(0, 0, 900, 900), ...box(300, 300, 600, 600)]), [[300, 300], [600, 300], [600, 600], [300, 600]]);
expect('A wall drawn twice', room(100, 100, [...box(0, 0, 400, 300), wall(0, 0, 400, 0), wall(100, 0, 300, 0)]), SQUARE);

const round = Array.from({ length: 200 }, (_, i) => [500 + 400 * Math.cos((i / 200) * 2 * Math.PI), 500 + 400 * Math.sin((i / 200) * 2 * Math.PI)]);
const tower = room(500, 500, round.map(([x, y], i) => wall(x, y, ...round[(i + 1) % round.length])));
check('A round tower of 200 walls: 64 corners at most, same size within 1%', tower.outline.length <= 64 && tower.outline.length >= 20
  && Math.abs(area(tower.outline) / (Math.PI * 400 * 400) - 1) < 0.01, `${tower.outline?.length} corners`);

// The sample campaign, in cells: a grid of 1.
const inCells = (x, y, walls) => roomAround({ x: x * GRID, y: y * GRID }, walls.map((w) => ({ ...w, x1: w.x1 * GRID, y1: w.y1 * GRID, x2: w.x2 * GRID, y2: w.y2 * GRID })), GRID, 64);
for (const [name, walls] of [['inn', INN_WALLS], ['upstairs', UPSTAIRS_WALLS], ['crypt', CRYPT_WALLS]]) {
  const xs = walls.flatMap((w) => [w.x1, w.x2]);
  const ys = walls.flatMap((w) => [w.y1, w.y2]);
  const rooms = new Map();
  let bad = 0;
  for (let x = Math.min(...xs) + 0.31; x < Math.max(...xs); x += 0.5) {
    for (let y = Math.min(...ys) + 0.27; y < Math.max(...ys); y += 0.5) {
      const r = inCells(x, y, walls);
      if (!r.outline) continue;
      if (!inside({ x: x * GRID, y: y * GRID }, r.outline)) bad++;
      rooms.set(r.outline.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).sort().join(' '), area(r.outline) / GRID / GRID);
    }
  }
  console.log(`      ${name}: ${rooms.size} rooms, ${[...rooms.values()].map((a) => a.toFixed(0)).join(' + ')} cells`);
  check(`Sample ${name}: rooms found, each around the point clicked`, rooms.size > 0 && bad === 0, `${rooms.size} rooms, ${bad} wrong`);
}

// Speed: a big level, 500 walls.
const many = [];
for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) many.push(...box(i * 200, j * 200, i * 200 + 200, j * 200 + 200));
const start = performance.now();
const cell = room(1100, 900, many);
const ms = performance.now() - start;
check(`${many.length} walls: the right room, quickly (${ms.toFixed(0)} ms)`, ms < 500 && same(cell.outline, [[1000, 800], [1200, 800], [1200, 1000], [1000, 1000]]), JSON.stringify(cell));

console.log(`\n${count - failed}/${count} passed`);
process.exit(failed ? 1 : 0);
