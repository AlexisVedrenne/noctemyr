import { ref } from 'vue';
import { WallStore } from 'src/stores/wall';
import type { WallDto, WallType } from 'src/interfaces/api/map/wallDto';

const HIT_THRESHOLD = 8;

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

export function useWallEditor(getStageId: () => string | undefined) {
  const wallStore = WallStore();

  const wallMode = ref<WallType | null>(null);
  const drawingAnchor = ref<{ x: number; y: number } | null>(null);
  const previewPos = ref<{ x: number; y: number } | null>(null);

  function setWallMode(type: WallType): void {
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
  }

  function onWallMouseMove(wx: number, wy: number): void {
    if (!wallMode.value) return;
    previewPos.value = { x: wx, y: wy };
  }

  async function onWallClick(wx: number, wy: number): Promise<boolean> {
    if (!wallMode.value) return false;
    const stageId = getStageId();
    if (!stageId) return false;

    if (!drawingAnchor.value) {
      drawingAnchor.value = { x: wx, y: wy };
      return true;
    }

    const a = drawingAnchor.value;
    // Ignore zero-length segment
    if (Math.hypot(wx - a.x, wy - a.y) < 2) return true;

    await wallStore.createWall(stageId, {
      x1: a.x, y1: a.y,
      x2: wx, y2: wy,
      type: wallMode.value,
      isDoorOpen: false,
    });

    // Chain: new anchor at B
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
      await wallStore.deleteWall(stageId, hit.id);
      return true;
    }
    return false;
  }

  function onWallEscape(): void {
    cancelDrawing();
    wallMode.value = null;
  }

  return {
    wallMode,
    drawingAnchor,
    previewPos,
    setWallMode,
    cancelDrawing,
    onWallMouseMove,
    onWallClick,
    onWallRightClick,
    onWallEscape,
  };
}
