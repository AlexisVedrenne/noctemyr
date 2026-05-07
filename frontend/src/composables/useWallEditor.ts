import { ref } from 'vue';
import { WallStore } from 'src/stores/wall';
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

export function useWallEditor(getStageId: () => string | undefined) {
  const wallStore = WallStore();

  const wallMode = ref<WallEditorMode | null>(null);
  const drawingAnchor = ref<{ x: number; y: number } | null>(null);
  const previewPos = ref<{ x: number; y: number } | null>(null);
  const selectedWallId = ref<string | null>(null);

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
    previewPos.value = { x: wx, y: wy };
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

    if (!drawingAnchor.value) {
      drawingAnchor.value = { x: wx, y: wy };
      return true;
    }

    const a = drawingAnchor.value;
    if (Math.hypot(wx - a.x, wy - a.y) < 2) return true;

    await wallStore.createWall(stageId, {
      x1: a.x, y1: a.y,
      x2: wx, y2: wy,
      type: wallMode.value,
      isDoorOpen: false,
    });

    drawingAnchor.value = { x: wx, y: wy };
    return true;
  }

  async function onWallRightClick(wx: number, wy: number): Promise<boolean> {
    if (!wallMode.value) return false;
    const stageId = getStageId();
    if (!stageId) return false;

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
    selectedWallId.value = null;
    await wallStore.deleteWall(stageId, id);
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
    setWallMode,
    cancelDrawing,
    onWallMouseMove,
    onWallClick,
    onWallRightClick,
    startWallDragSetup,
    deleteSelectedWall,
    onWallEscape,
  };
}
