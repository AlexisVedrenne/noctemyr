import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { Notify } from 'quasar';
import { useI18n } from 'vue-i18n';
import { RoofStore } from 'src/stores/roof';
import type { RoofPoint } from 'src/interfaces/api/map/roofDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

interface RoofEditorOptions {
  /** Element holding the map (listeners in capture phase while the tool is on). */
  container: () => HTMLElement | null;
  screenToWorld: (clientX: number, clientY: number) => RoofPoint;
  getStageId: () => string | null;
  gridSize: () => number;
  scale: () => number;
  walls: () => WallDto[];
}

type Drag =
  | { kind: 'vertex'; roofId: string; index: number; moved: boolean }
  | { kind: 'body'; roofId: string; from: RoofPoint; orig: RoofPoint[]; moved: boolean };

/** Distance in screen pixels under which a click "hits" a corner / snaps. */
const HIT_PX = 10;
const SNAP_PX = 12;
/** Mouse travel (screen px) that turns a click into a rectangle drag. */
const DRAG_PX = 6;

function inside(p: RoofPoint, poly: RoofPoint[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/**
 * The GM's "Roof" tool (prepare mode). Drag = rectangle; click by click = polygon, closed by a
 * double-click, Enter or a click on its first corner (Backspace removes the last corner).
 * Corners snap to wall ends, then to grid crossings (Alt = free). On an existing roof: click =
 * select, drag a corner = move it, drag inside = move the roof, Delete = delete with "Undo".
 */
export function useRoofEditor(opts: RoofEditorOptions) {
  const { t } = useI18n();
  const roofStore = RoofStore();

  const active = ref(false);
  const draft = ref<RoofPoint[]>([]);
  const hover = ref<RoofPoint | null>(null);
  const rect = ref<{ a: RoofPoint; b: RoofPoint } | null>(null);
  const selectedId = ref<string | null>(null);
  /** Corners shown while a roof is dragged (saved on release). */
  const dragPoints = ref<{ roofId: string; points: RoofPoint[] } | null>(null);

  let pending: { world: RoofPoint; sx: number; sy: number } | null = null;
  let drag: Drag | null = null;

  const roofs = computed(() => roofStore.getByStage(opts.getStageId()));

  const px = (screen: number) => screen / Math.max(0.05, opts.scale());

  function snap(p: RoofPoint, free: boolean): RoofPoint {
    if (free) return p;
    let best: RoofPoint | null = null;
    let bestD = px(SNAP_PX);
    for (const w of opts.walls()) {
      for (const q of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) { bestD = d; best = q; }
      }
    }
    if (best) return { ...best };
    const g = opts.gridSize();
    if (g > 0) {
      const q = { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g };
      if (Math.hypot(q.x - p.x, q.y - p.y) < px(SNAP_PX)) return q;
    }
    return p;
  }

  function onMap(e: MouseEvent): boolean {
    const el = e.target as Element | null;
    return !!el?.closest('.map-stage') && !el.closest('button, .sg-mapbtn, .q-menu');
  }

  function hitCorner(p: RoofPoint): { roofId: string; index: number } | null {
    const id = selectedId.value;
    const roof = roofs.value.find((r) => r.id === id);
    if (!roof) return null;
    const i = roof.points.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < px(HIT_PX));
    return i >= 0 ? { roofId: roof.id, index: i } : null;
  }

  function roofAt(p: RoofPoint): string | null {
    for (let i = roofs.value.length - 1; i >= 0; i--) {
      const r = roofs.value[i]!;
      if (inside(p, r.points)) return r.id;
    }
    return null;
  }

  async function create(points: RoofPoint[]): Promise<void> {
    const stageId = opts.getStageId();
    if (!stageId) return;
    // Clicks that landed on the same spot (double-click) count once.
    const clean = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y) > 0.5);
    if (clean.length > 3 && Math.hypot(clean[0]!.x - clean[clean.length - 1]!.x, clean[0]!.y - clean[clean.length - 1]!.y) < 0.5) clean.pop();
    if (clean.length < 3) return;
    const roof = await roofStore.createRoof(stageId, clean.slice(0, 64));
    if (roof) selectedId.value = roof.id;
  }

  function finishDraft(): boolean {
    if (draft.value.length < 3) return false;
    const pts = draft.value;
    draft.value = [];
    void create(pts);
    return true;
  }

  function onDown(e: MouseEvent): void {
    if (e.button !== 0 || !onMap(e)) return;
    e.stopPropagation();
    e.preventDefault();
    const raw = opts.screenToWorld(e.clientX, e.clientY);
    const p = snap(raw, e.altKey);
    if (draft.value.length) {
      const first = draft.value[0]!;
      if (draft.value.length >= 3 && Math.hypot(first.x - raw.x, first.y - raw.y) < px(HIT_PX)) finishDraft();
      else if (draft.value.length < 64) draft.value = [...draft.value, p];
      return;
    }
    const corner = hitCorner(raw);
    if (corner) {
      drag = { kind: 'vertex', ...corner, moved: false };
      return;
    }
    const id = roofAt(raw);
    if (id) {
      selectedId.value = id;
      const roof = roofs.value.find((r) => r.id === id)!;
      drag = { kind: 'body', roofId: id, from: raw, orig: roof.points.map((q) => ({ ...q })), moved: false };
      return;
    }
    if (selectedId.value) {
      selectedId.value = null;
      return;
    }
    pending = { world: p, sx: e.clientX, sy: e.clientY };
  }

  function onMove(e: MouseEvent): void {
    const raw = opts.screenToWorld(e.clientX, e.clientY);
    const p = snap(raw, e.altKey);
    hover.value = onMap(e) ? p : null;
    if (pending) {
      if (rect.value || Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) > DRAG_PX) rect.value = { a: pending.world, b: p };
      return;
    }
    if (!drag) return;
    const roof = roofs.value.find((r) => r.id === drag!.roofId);
    if (!roof) return;
    if (drag.kind === 'vertex') {
      const pts = (dragPoints.value?.points ?? roof.points).map((q) => ({ ...q }));
      pts[drag.index] = p;
      dragPoints.value = { roofId: roof.id, points: pts };
      drag.moved = true;
    } else {
      // Moving the whole roof keeps its shape; its first corner snaps.
      const dx0 = raw.x - drag.from.x;
      const dy0 = raw.y - drag.from.y;
      if (!drag.moved && Math.hypot(dx0, dy0) < px(DRAG_PX)) return;
      const first = drag.orig[0]!;
      const target = snap({ x: first.x + dx0, y: first.y + dy0 }, e.altKey);
      const dx = target.x - first.x;
      const dy = target.y - first.y;
      dragPoints.value = { roofId: roof.id, points: drag.orig.map((q) => ({ x: q.x + dx, y: q.y + dy })) };
      drag.moved = true;
    }
  }

  function onUp(e: MouseEvent): void {
    if (e.button !== 0) return;
    if (pending) {
      const start = pending.world;
      pending = null;
      const r = rect.value;
      rect.value = null;
      if (r) {
        const minX = Math.min(r.a.x, r.b.x);
        const maxX = Math.max(r.a.x, r.b.x);
        const minY = Math.min(r.a.y, r.b.y);
        const maxY = Math.max(r.a.y, r.b.y);
        const min = Math.max(4, opts.gridSize() / 4);
        if (maxX - minX >= min && maxY - minY >= min) {
          void create([{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }]);
        }
      } else {
        // A click without moving: first corner of a polygon.
        draft.value = [start];
      }
      e.stopPropagation();
      return;
    }
    if (drag) {
      const d = drag;
      drag = null;
      const moved = dragPoints.value;
      dragPoints.value = null;
      const stageId = opts.getStageId();
      if (d.moved && moved && stageId) void roofStore.updateRoof(stageId, d.roofId, moved.points);
      e.stopPropagation();
    }
  }

  function swallow(e: MouseEvent): void {
    if (e.button !== 0 || !onMap(e)) return;
    e.stopPropagation();
    if (e.type === 'dblclick') finishDraft();
  }

  function onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Enter' && finishDraft()) {
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key === 'Backspace' && draft.value.length) {
      draft.value = draft.value.slice(0, -1);
      e.preventDefault();
      e.stopPropagation();
    }
  }

  let bound: HTMLElement | null = null;
  function bind(on: boolean): void {
    if (bound) {
      bound.removeEventListener('mousedown', onDown, true);
      bound.removeEventListener('mousemove', onMove, true);
      bound.removeEventListener('mouseup', onUp, true);
      bound.removeEventListener('click', swallow, true);
      bound.removeEventListener('dblclick', swallow, true);
      window.removeEventListener('keydown', onKey, true);
      bound = null;
    }
    const el = on ? opts.container() : null;
    if (!el) return;
    el.addEventListener('mousedown', onDown, true);
    el.addEventListener('mousemove', onMove, true);
    el.addEventListener('mouseup', onUp, true);
    el.addEventListener('click', swallow, true);
    el.addEventListener('dblclick', swallow, true);
    window.addEventListener('keydown', onKey, true);
    bound = el;
  }
  watch(active, (on) => {
    bind(on);
    if (!on) reset();
  });
  // Another level: nothing in progress carries over.
  watch(() => opts.getStageId(), () => reset());
  onBeforeUnmount(() => bind(false));

  function reset(): void {
    draft.value = [];
    rect.value = null;
    hover.value = null;
    pending = null;
    drag = null;
    dragPoints.value = null;
    selectedId.value = null;
  }

  /** Escape: drops the polygon in progress, else the selection, else leaves the tool. */
  function escape(): boolean {
    if (!active.value) return false;
    if (draft.value.length || rect.value) {
      draft.value = [];
      rect.value = null;
      pending = null;
      return true;
    }
    if (selectedId.value) {
      selectedId.value = null;
      return true;
    }
    active.value = false;
    return true;
  }

  /** Delete key: deletes the selected roof, with an "Undo" (no confirmation, as the walls). */
  async function deleteSelected(): Promise<boolean> {
    const stageId = opts.getStageId();
    const id = selectedId.value;
    if (!active.value || !stageId || !id) return false;
    const roof = roofs.value.find((r) => r.id === id);
    selectedId.value = null;
    if (!(await roofStore.deleteRoof(stageId, id)) || !roof) return true;
    Notify.create({
      type: 'info',
      message: t('game.roof.deleted'),
      timeout: 6000,
      actions: [{
        label: t('game.wall.undo'),
        color: 'white',
        handler: () => { void roofStore.createRoof(stageId, roof.points); },
      }],
    });
    return true;
  }

  return { active, draft, hover, rect, selectedId, dragPoints, roofs, escape, deleteSelected };
}
