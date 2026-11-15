import { ref, computed, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import session from 'src/plugin/localStorage';
import { useSharedRuler } from 'src/composables/useSharedRuler';
import { useDrawingTool } from 'src/composables/useDrawingTool';

/**
 * Measuring tools of the game page: local ruler (rendered + broadcast throttled), remote
 * rulers, and the ephemeral drawing tool. Ruler and drawing modes are mutually exclusive.
 * The page's pointer handlers call startRuler / moveRuler / endRuler.
 */
export function useRuler(
  getPan: () => { x: number; y: number },
  getScale: () => number,
  getGridSize: () => number,
  getCurrentUserId: () => string | null,
) {
  const campaign = CampaignStore();
  const map = MapStore();

  const rulerMode = ref(false);
  const rulerStart = ref<{ x: number; y: number } | null>(null);
  const rulerEnd = ref<{ x: number; y: number } | null>(null);
  const rulerColor = computed(() => {
    const p = campaign.currentPlayers.find((pl) => pl.id === getCurrentUserId());
    return (p?.color && p.color !== '') ? p.color : '#FFD166';
  });

  const { remoteRulerSvgData, setRemoteRuler } = useSharedRuler(
    getPan,
    () => getScale(),
    () => getGridSize(),
  );

  const {
    drawingMode, isDrawing,
    startDrawing, continueDrawing, finishDrawing, cancelDrawing,
    spawnStroke: spawnRemoteStroke,
    strokesSvgData, currentStrokeSvgPoints,
  } = useDrawingTool(getPan, () => getScale());

  // Mutual exclusion: ruler and drawing modes
  watch(drawingMode, (v) => {
    if (v) rulerMode.value = false;
    if (!v) cancelDrawing();
  });
  watch(rulerMode, (v) => {
    if (v && drawingMode.value) drawingMode.value = false;
  });

  let _lastRulerSend = 0;

  const rulerSvgData = computed(() => {
    const s = rulerStart.value, e = rulerEnd.value;
    if (!s || !e) return null;
    const sc = getScale();
    const sx1 = getPan().x + s.x * sc, sy1 = getPan().y + s.y * sc;
    const sx2 = getPan().x + e.x * sc, sy2 = getPan().y + e.y * sc;
    const dx = e.x - s.x, dy = e.y - s.y;
    const dist = Math.hypot(dx, dy);
    const cells = dist / getGridSize();
    const stepDots: { x: number; y: number }[] = [];
    if (dist > 1) {
      const numSteps = Math.floor(cells);
      for (let i = 1; i <= numSteps; i++) {
        const t = (i * getGridSize()) / dist;
        stepDots.push({ x: getPan().x + (s.x + dx * t) * sc, y: getPan().y + (s.y + dy * t) * sc });
      }
    }
    return { sx1, sy1, sx2, sy2, cells, stepDots, midX: (sx1 + sx2) / 2, midY: (sy1 + sy2) / 2 };
  });

  function startRuler(wx: number, wy: number) {
    rulerStart.value = { x: wx, y: wy };
  }

  // Called on every pointer move: extends the ruler and broadcasts it (~25 Hz).
  function moveRuler(wx: number, wy: number) {
    if (rulerMode.value && rulerStart.value) {
      rulerEnd.value = { x: wx, y: wy };
      // Throttled broadcast (~25Hz)
      const now = Date.now();
      if (now - _lastRulerSend > 40) {
        _lastRulerSend = now;
        const stageId = map.currentStage?.id;
        if (stageId) {
          const user = session.getUser();
          const senderName = user?.pseudo ?? user?.email ?? 'Anonyme';
          void realtime.sendRuler(stageId, rulerStart.value.x, rulerStart.value.y, rulerEnd.value.x, rulerEnd.value.y, senderName, rulerColor.value);
        }
      }
    }
  }

  // Called on pointer up: broadcast a clear, then reset the local ruler.
  function endRuler() {
    if (rulerMode.value) {
      // Broadcast clear before wiping local state
      const stageId = map.currentStage?.id;
      if (stageId) {
        const user = session.getUser();
        const senderName = user?.pseudo ?? user?.email ?? 'Anonyme';
        void realtime.sendRuler(stageId, null, null, null, null, senderName, rulerColor.value);
      }
      rulerStart.value = null;
      rulerEnd.value = null;
    }
  }

  return {
    rulerMode, rulerColor, rulerSvgData, remoteRulerSvgData, setRemoteRuler,
    startRuler, moveRuler, endRuler,
    drawingMode, isDrawing, startDrawing, continueDrawing, finishDrawing,
    spawnRemoteStroke, strokesSvgData, currentStrokeSvgPoints,
  };
}
