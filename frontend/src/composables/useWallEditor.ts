import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { WallStore } from 'src/stores/wall';
import { t } from 'src/plugin/i18n';
import type { WallDto, WallEditorMode } from 'src/interfaces/api/map/wallDto';

const HIT_THRESHOLD = 12;
const ENDPOINT_THRESHOLD = 15;

function hitTestWall(wx: number, wy: number, walls: WallDto[]): WallDto | null {
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) continue;
    const t = Math.max(0, Math.min(1, ((wx - wall.x1) * dx + (wy - wall.y1) * dy) / lenSq));
    const dist = Math.hypot(wx - (wall.x1 + t * dx), wy - (wall.y1 + t * dy));
    if (dist <= HIT_THRESHOLD) return wall;
  }
  return null;
}

export type WallDragInfo =
  | { kind: 'endpoint'; wall: WallDto; point: 'start' | 'end' }
  | { kind: 'body'; wall: WallDto };

export function useWallEditor(
  getStageId: () => string | undefined,
  getGridSize?: () => number,
) {
  // The installed Notify ($q): `Notify` imported in a .ts file may be another, never installed copy.
  const $q = useQuasar();
  const wallStore = WallStore();

  const wallMode = ref<WallEditorMode | null>(null);
  const drawingAnchor = ref<{ x: number; y: number } | null>(null);
  const previewPos = ref<{ x: number; y: number } | null>(null);
  const selectedWallId = ref<string | null>(null);
  const wallSnapEnabled = ref(false);
  const snapTargetPos = ref<{ x: number; y: number } | null>(null);

  function snapPoint(x: number, y: number): { x: number; y: number } {
    // Wall magnet — snap to closest point on any wall (endpoint OR body)
    const stageId = getStageId();
    if (stageId) {
      const walls = wallStore.getByStage(stageId);
      const threshold = getGridSize ? Math.min(getGridSize() * 0.4, 28) : 24;
      let closest: { x: number; y: number } | null = null;
      let closestDist = threshold;
      const anchor = drawingAnchor.value;

      for (const w of walls) {
        // Closest point on segment
        const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
        const lenSq = dx * dx + dy * dy;
        let cx: number, cy: number;
        if (lenSq === 0) {
          cx = w.x1; cy = w.y1;
        } else {
          const t = Math.max(0, Math.min(1, ((x - w.x1) * dx + (y - w.y1) * dy) / lenSq));
          cx = w.x1 + t * dx; cy = w.y1 + t * dy;
        }
        // Skip if this point is the current anchor (avoid self-snap at chain start)
        if (anchor && Math.hypot(cx - anchor.x, cy - anchor.y) < 1) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d < closestDist) { closestDist = d; closest = { x: cx, y: cy }; }
      }

      if (closest) {
        snapTargetPos.value = closest;
        return closest;
      }
    }
    snapTargetPos.value = null;

    // Grid snap
    if (!wallSnapEnabled.value || !getGridSize) return { x, y };
    const g = getGridSize();
    return { x: Math.round(x / g) * g, y: Math.round(y / g) * g };
  }

  function toggleWallSnap(): void {
    wallSnapEnabled.value = !wallSnapEnabled.value;
  }

  function setWallMode(type: WallEditorMode): void {
    if (wallMode.value === type) {
      cancelDrawing();
      wallMode.value = null;
    } else {
      cancelDrawing();
      wallMode.value = type;
    }
  }

  function cancelDrawing(): void {
    drawingAnchor.value = null;
    previewPos.value = null;
    if (wallMode.value !== 'select') selectedWallId.value = null;
  }

  function onWallMouseMove(wx: number, wy: number): void {
    if (!wallMode.value || wallMode.value === 'select') return;
    const p = snapPoint(wx, wy);
    previewPos.value = { x: p.x, y: p.y };
  }

  async function onWallClick(wx: number, wy: number): Promise<boolean> {
    if (!wallMode.value) return false;
    const stageId = getStageId();
    if (!stageId) return false;

    if (wallMode.value === 'select') {
      const walls = wallStore.getByStage(stageId);
      const hit = hitTestWall(wx, wy, walls);
      selectedWallId.value = hit?.id ?? null;
      return true;
    }

    const p = snapPoint(wx, wy);

    if (!drawingAnchor.value) {
      drawingAnchor.value = { x: p.x, y: p.y };
      return true;
    }

    const a = drawingAnchor.value;
    if (Math.hypot(p.x - a.x, p.y - a.y) < 2) return true;

    const created = await wallStore.createWall(stageId, {
      x1: a.x, y1: a.y,
      x2: p.x, y2: p.y,
      type: wallMode.value,
      isDoorOpen: false,
      soundPreset: wallMode.value === 'door' ? 'wood' : null,
    });
    // Not created (the store said why): the segment can be tried again from the same point.
    if (created) drawingAnchor.value = { x: p.x, y: p.y };
    return true;
  }

  async function onWallRightClick(wx: number, wy: number): Promise<boolean> {
    if (!wallMode.value) return false;
    const stageId = getStageId();
    if (!stageId) return false;

    // Draw mode with anchor set → cancel segment, don't delete anything
    if (wallMode.value !== 'select' && drawingAnchor.value) {
      cancelDrawing();
      return true;
    }

    const walls = wallStore.getByStage(stageId);
    const hit = hitTestWall(wx, wy, walls);
    if (hit) {
      if (selectedWallId.value === hit.id) selectedWallId.value = null;
      await wallStore.deleteWall(stageId, hit.id);
      return true;
    }
    return false;
  }

  // Returns drag info for the pointerdown position. Selects the wall.
  // Priority: endpoints of already-selected wall → body of any wall (selects it).
  function startWallDragSetup(wx: number, wy: number): WallDragInfo | null {
    if (wallMode.value !== 'select') return null;
    const stageId = getStageId();
    if (!stageId) return null;
    const walls = wallStore.getByStage(stageId);

    // Check endpoints of the already-selected wall first
    if (selectedWallId.value) {
      const sel = walls.find((w) => w.id === selectedWallId.value);
      if (sel) {
        if (Math.hypot(wx - sel.x1, wy - sel.y1) <= ENDPOINT_THRESHOLD)
          return { kind: 'endpoint', wall: sel, point: 'start' };
        if (Math.hypot(wx - sel.x2, wy - sel.y2) <= ENDPOINT_THRESHOLD)
          return { kind: 'endpoint', wall: sel, point: 'end' };
        if (hitTestWall(wx, wy, [sel])) return { kind: 'body', wall: sel };
      }
    }

    // Hit-test all walls (select a new one)
    const hit = hitTestWall(wx, wy, walls);
    if (!hit) {
      selectedWallId.value = null;
      return null;
    }
    selectedWallId.value = hit.id;

    if (Math.hypot(wx - hit.x1, wy - hit.y1) <= ENDPOINT_THRESHOLD)
      return { kind: 'endpoint', wall: hit, point: 'start' };
    if (Math.hypot(wx - hit.x2, wy - hit.y2) <= ENDPOINT_THRESHOLD)
      return { kind: 'endpoint', wall: hit, point: 'end' };
    return { kind: 'body', wall: hit };
  }

  async function deleteSelectedWall(): Promise<boolean> {
    if (!selectedWallId.value) return false;
    const stageId = getStageId();
    if (!stageId) return false;
    const id = selectedWallId.value;
    const wall = wallStore.getByStage(stageId).find((w) => w.id === id);
    selectedWallId.value = null;
    if (!(await wallStore.deleteWall(stageId, id)) || !wall) return true;
    // No confirmation (it would slow drawing down): an "Undo" puts the same wall back.
    $q.notify({
      type: 'info',
      message: t('game.wall.deleted'),
      timeout: 6000,
      actions: [{
        label: t('game.wall.undo'),
        color: 'white',
        handler: () => {
          void wallStore.createWall(stageId, {
            x1: wall.x1, y1: wall.y1, x2: wall.x2, y2: wall.y2,
            type: wall.type, isDoorOpen: wall.isDoorOpen,
            isDoorLocked: wall.isDoorLocked, soundPreset: wall.soundPreset ?? null,
          });
        },
      }],
    });
    return true;
  }

  function onWallEscape(): void {
    cancelDrawing();
    wallMode.value = null;
    selectedWallId.value = null;
  }

  return {
    wallMode,
    drawingAnchor,
    previewPos,
    selectedWallId,
    wallSnapEnabled,
    snapTargetPos,
    setWallMode,
    cancelDrawing,
    onWallMouseMove,
    onWallClick,
    onWallRightClick,
    startWallDragSetup,
    deleteSelectedWall,
    onWallEscape,
    toggleWallSnap,
    snapPoint,
  };
}
