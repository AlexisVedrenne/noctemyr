import { ref, computed } from 'vue';
import { realtime } from 'src/boot/realtime';

export interface DrawingStroke {
  id: string;
  senderId: string;
  senderColor: string;
  points: number[]; // flat world-coord array [x1,y1,x2,y2,...]
}

const LIFETIME_MS = 5_000;
// Minimum world-unit movement between sampled points (avoids bloated arrays)
const MIN_SAMPLE_DIST = 2;

function toSvgPoints(pts: number[], pan: { x: number; y: number }, sc: number): string {
  const parts: string[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    parts.push(`${pan.x + pts[i]! * sc},${pan.y + pts[i + 1]! * sc}`);
  }
  return parts.join(' ');
}

export function useDrawingTool(
  getPan: () => { x: number; y: number },
  getScale: () => number,
) {
  const drawingMode = ref(false);
  const isDrawing = ref(false);
  const currentPoints = ref<number[]>([]);
  const activeStrokes = ref<DrawingStroke[]>([]);

  function startDrawing(worldX: number, worldY: number) {
    isDrawing.value = true;
    currentPoints.value = [worldX, worldY];
  }

  function continueDrawing(worldX: number, worldY: number) {
    if (!isDrawing.value) return;
    const pts = currentPoints.value;
    if (pts.length >= 2) {
      const dx = worldX - pts[pts.length - 2]!;
      const dy = worldY - pts[pts.length - 1]!;
      if (Math.hypot(dx, dy) < MIN_SAMPLE_DIST) return;
    }
    currentPoints.value = [...pts, worldX, worldY];
  }

  function finishDrawing(stageId: string | null | undefined, senderId: string, senderColor: string) {
    if (!isDrawing.value) return;
    const pts = [...currentPoints.value];
    isDrawing.value = false;
    currentPoints.value = [];
    if (pts.length < 4) return;
    spawnStroke(senderId, senderColor, pts);
    if (stageId) void realtime.sendDrawing(stageId, pts, senderColor);
  }

  function cancelDrawing() {
    isDrawing.value = false;
    currentPoints.value = [];
  }

  const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

  function spawnStroke(senderId: string, senderColor: string, points: number[]) {
    const safeColor = HEX_COLOR.test(senderColor) ? senderColor : '#8b5cf6';
    const id = crypto.randomUUID();
    activeStrokes.value = [...activeStrokes.value, { id, senderId, senderColor: safeColor, points }];
    setTimeout(() => {
      activeStrokes.value = activeStrokes.value.filter((s) => s.id !== id);
    }, LIFETIME_MS);
  }

  const strokesSvgData = computed(() => {
    const pan = getPan();
    const sc = getScale();
    return activeStrokes.value.map((s) => ({
      id: s.id,
      color: s.senderColor,
      points: toSvgPoints(s.points, pan, sc),
    }));
  });

  const currentStrokeSvgPoints = computed((): string | null => {
    if (!isDrawing.value || currentPoints.value.length < 4) return null;
    const pan = getPan();
    const sc = getScale();
    return toSvgPoints(currentPoints.value, pan, sc);
  });

  return {
    drawingMode,
    isDrawing,
    startDrawing,
    continueDrawing,
    finishDrawing,
    cancelDrawing,
    spawnStroke,
    strokesSvgData,
    currentStrokeSvgPoints,
  };
}
