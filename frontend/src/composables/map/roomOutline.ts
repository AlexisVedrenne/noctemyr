// The room around a point, from the walls that close it (the "Roof" tool, double-click).
// Pure geometry, no import with a value: tests/unit/room-outline.mjs runs this file in Node as it is.
import type { RoofPoint } from 'src/interfaces/api/map/roofDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

type Point = RoofPoint;
export type RoomWall = Pick<WallDto, 'x1' | 'y1' | 'x2' | 'y2' | 'type'>;
interface Segment { a: Point; b: Point }
/** Walls cut wherever they meet: `links[i]` = the nodes joined to node i. */
interface Graph { nodes: Point[]; links: Set<number>[] }

/** `outline`: corners of the room. Without it, `openEnds`: wall ends seen from the point that touch nothing. */
export type RoomResult = { outline: Point[] } | { outline: null; openEnds: Point[] };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Closest point of segment a-b to p, and its distance. */
export function onSegment(p: Point, a: Point, b: Point): { point: Point; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  const point = { x: a.x + t * dx, y: a.y + t * dy };
  return { point, dist: distance(point, p) };
}

export function inside(p: Point, poly: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Twice the signed area: positive for a face walked by `faces` around its inside. */
function area2(poly: Point[]): number {
  let sum = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]!; sum += a.x * b.y - b.x * a.y; });
  return sum;
}

/** Where two segments cross, both strictly inside; else null. */
function crossing(s: Segment, o: Segment): Point | null {
  const d1 = cross(o.a, o.b, s.a);
  const d2 = cross(o.a, o.b, s.b);
  const d3 = cross(s.a, s.b, o.a);
  const d4 = cross(s.a, s.b, o.b);
  if (d1 * d2 >= 0 || d3 * d4 >= 0) return null;
  const t = d1 / (d1 - d2);
  return { x: s.a.x + t * (s.b.x - s.a.x), y: s.a.y + t * (s.b.y - s.a.y) };
}

function buildGraph(segments: Segment[], weld: number): Graph {
  const cuts = segments.map((s) => [s.a, s.b]);
  segments.forEach((s, i) => {
    for (let j = i + 1; j < segments.length; j++) {
      const o = segments[j]!;
      if (Math.max(s.a.x, s.b.x) + weld < Math.min(o.a.x, o.b.x) || Math.max(o.a.x, o.b.x) + weld < Math.min(s.a.x, s.b.x)
        || Math.max(s.a.y, s.b.y) + weld < Math.min(o.a.y, o.b.y) || Math.max(o.a.y, o.b.y) + weld < Math.min(s.a.y, s.b.y)) continue;
      // An end on the other wall cuts it there (walls in a T, or laid over one another).
      let touch = false;
      for (const p of [o.a, o.b]) if (onSegment(p, s.a, s.b).dist <= weld) { cuts[i]!.push(p); touch = true; }
      for (const p of [s.a, s.b]) if (onSegment(p, o.a, o.b).dist <= weld) { cuts[j]!.push(p); touch = true; }
      const x = touch ? null : crossing(s, o);
      if (x) { cuts[i]!.push(x); cuts[j]!.push(x); }
    }
  });
  const nodes: Point[] = [];
  const links: Set<number>[] = [];
  const nodeAt = (p: Point) => {
    const known = nodes.findIndex((n) => distance(n, p) <= weld);
    if (known >= 0) return known;
    links.push(new Set());
    return nodes.push({ x: p.x, y: p.y }) - 1;
  };
  segments.forEach((s, i) => {
    const along = (p: Point) => (p.x - s.a.x) * (s.b.x - s.a.x) + (p.y - s.a.y) * (s.b.y - s.a.y);
    const path = cuts[i]!.sort((p, q) => along(p) - along(q)).map(nodeAt);
    for (let k = 1; k < path.length; k++) {
      const [u, v] = [path[k - 1]!, path[k]!];
      if (u !== v) { links[u]!.add(v); links[v]!.add(u); }
    }
  });
  return { nodes, links };
}

const edgesOf = (g: Graph) => g.links.flatMap((set, u) => [...set].filter((v) => v > u).map((v) => [u, v] as const));
const looseEnds = (g: Graph) => g.links.flatMap((set, i) => (set.size === 1 ? [i] : []));

/** Short segments that close the small gaps: from a loose end to another one, else to the nearest wall. */
function patches(g: Graph, gap: number): Segment[] {
  const loose = looseEnds(g);
  const edges = edgesOf(g);
  return loose.flatMap((i) => {
    const p = g.nodes[i]!;
    const [next] = [...g.links[i]!];
    // A stub shorter than the gap would be joined back to the wall it stands on.
    const stub = distance(p, g.nodes[next!]!) <= gap * 1.5;
    let best: Point | null = null;
    let bestDist = gap;
    for (const j of loose) {
      const d = distance(p, g.nodes[j]!);
      if (j !== i && j !== next && d <= bestDist) { bestDist = d; best = g.nodes[j]!; }
    }
    if (!best) {
      for (const [u, v] of edges) {
        if (u === i || v === i || (stub && (u === next || v === next))) continue;
        const hit = onSegment(p, g.nodes[u]!, g.nodes[v]!);
        if (hit.dist <= bestDist) { bestDist = hit.dist; best = hit.point; }
      }
    }
    return best ? [{ a: p, b: best }] : [];
  });
}

/** Every face of the graph, as lists of nodes (each edge is walked once in each direction). */
function faces(g: Graph): number[][] {
  const around = g.links.map((set, i) => {
    const o = g.nodes[i]!;
    const angle = (n: number) => Math.atan2(g.nodes[n]!.y - o.y, g.nodes[n]!.x - o.x);
    return [...set].sort((a, b) => angle(a) - angle(b));
  });
  const walked = new Set<string>();
  const found: number[][] = [];
  g.links.forEach((set, from) => {
    for (const to of set) {
      let [u, v] = [from, to];
      const face: number[] = [];
      while (!walked.has(`${u}>${v}`)) {
        walked.add(`${u}>${v}`);
        face.push(u);
        const turn = around[v]!;
        const next = turn[(turn.indexOf(u) + turn.length - 1) % turn.length]!;
        [u, v] = [v, next];
      }
      if (face.length) found.push(face);
    }
  });
  return found;
}

/** Drops the walls that close nothing: the same face is on both sides (a partition, a link to a pillar). */
function dropPartitions(g: Graph): void {
  const side = new Map<string, number>();
  faces(g).forEach((face, f) => face.forEach((u, i) => side.set(`${u}>${face[(i + 1) % face.length]!}`, f)));
  for (const [u, v] of edgesOf(g)) {
    if (side.get(`${u}>${v}`) !== side.get(`${v}>${u}`)) continue;
    g.links[u]!.delete(v);
    g.links[v]!.delete(u);
  }
}

/** A face that meets itself at a corner (a pillar touching a wall): its simple loops. */
function simpleLoops(face: number[]): number[][] {
  const loops: number[][] = [];
  const path: number[] = [];
  for (const n of face) {
    const at = path.indexOf(n);
    if (at >= 0) loops.push(path.splice(at));
    path.push(n);
  }
  return [...loops, path];
}

/** Corners farther than `tolerance` from a straight line between the kept ones (Douglas-Peucker). */
function thin(line: Point[], tolerance: number): Point[] {
  const [a, b] = [line[0]!, line[line.length - 1]!];
  let far = 0;
  let farDist = tolerance;
  for (let i = 1; i < line.length - 1; i++) {
    const d = onSegment(line[i]!, a, b).dist;
    if (d > farDist) { farDist = d; far = i; }
  }
  return far ? [...thin(line.slice(0, far + 1), tolerance).slice(0, -1), ...thin(line.slice(far), tolerance)] : [a, b];
}

function simplify(ring: Point[], maxPoints: number): Point[] {
  // Two corners that are certainly kept: the farthest from the first one, then the farthest from that one.
  const farthest = (from: Point) => ring.reduce((best, p, i) => (distance(p, from) > distance(ring[best]!, from) ? i : best), 0);
  const start = farthest(ring[0]!);
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const half = turned.reduce((best, p, i) => (distance(p, turned[0]!) > distance(turned[best]!, turned[0]!) ? i : best), 0);
  for (let tolerance = 0.5; ; tolerance *= 1.5) {
    const points = [...thin(turned.slice(0, half + 1), tolerance).slice(0, -1), ...thin([...turned.slice(half), turned[0]!], tolerance).slice(0, -1)];
    if (points.length <= maxPoints) return points;
  }
}

/**
 * The smallest closed room around `p`. Doors and windows close it, open or not; invisible walls do
 * not count. Gaps under a quarter of a cell are closed. What stands in the room (pillar, partition)
 * is part of it: a roof has no hole.
 */
export function roomAround(p: Point, walls: RoomWall[], gridSize: number, maxPoints: number): RoomResult {
  const cell = gridSize > 0 ? gridSize : 50;
  const weld = Math.max(1, cell * 0.04);
  const segments = walls
    .filter((w) => w.type !== 'invisible')
    .map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } }))
    .filter((s) => distance(s.a, s.b) > weld);
  let graph = buildGraph(segments, weld);
  graph = buildGraph([...segments, ...patches(graph, cell / 4)], weld);

  const open = looseEnds(graph).map((i) => ({ i, at: graph.nodes[i]! }));
  const all = edgesOf(graph);
  const seen = open.filter(({ i, at }) => !all.some(([u, v]) => u !== i && v !== i && crossing({ a: p, b: at }, { a: graph.nodes[u]!, b: graph.nodes[v]! })));

  dropPartitions(graph);
  let room: Point[] | null = null;
  for (const face of faces(graph)) {
    for (const loop of simpleLoops(face)) {
      const poly = loop.map((n) => graph.nodes[n]!);
      if (poly.length < 3 || area2(poly) < cell * cell / 8 || !inside(p, poly)) continue;
      if (!room || area2(poly) < area2(room)) room = poly;
    }
  }
  if (room) return { outline: simplify(room, maxPoints) };
  return { outline: null, openEnds: seen.map((e) => e.at).sort((a, b) => distance(a, p) - distance(b, p)).slice(0, 6) };
}
