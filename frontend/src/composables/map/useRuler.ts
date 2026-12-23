import { ref, computed, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import session from 'src/plugin/localStorage';
import { useSharedRuler } from 'src/composables/map/useSharedRuler';
import { useDrawingTool } from 'src/composables/map/useDrawingTool';

/** Interval between two ruler broadcasts: the hub drops anything sent less than 80 ms apart. */
const RULER_SEND_MS = 90;

/**
 * Measuring tools of the game page: local ruler (rendered + broadcast throttled), remote
 * rulers, and the ephemeral drawing tool. Ruler and drawing modes are mutually exclusive.
 * The page's pointer handlers call startRuler / moveRuler / endRuler.
 * Ruler ends snap to the centre of a cell; Shift held = free measure.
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

  /** Centre of the cell holding the point, or the point itself when `free`. */
  function snap(wx: number, wy: number, free: boolean) {
    if (free) return { x: wx, y: wy };
    const g = getGridSize();
    return { x: Math.floor(wx / g) * g + g / 2, y: Math.floor(wy / g) * g + g / 2 };
  }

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

  // Broadcast: at most one send per RULER_SEND_MS, and the latest position always goes out.
  let lastSend = 0;
  let pendingSend: ReturnType<typeof setTimeout> | null = null;

  function senderName() {
    const user = session.getUser();
    return user?.pseudo ?? user?.email ?? 'Anonyme';
  }

  function sendNow() {
    pendingSend = null;
    const stageId = map.currentStage?.id;
    const s = rulerStart.value, e = rulerEnd.value;
    if (!stageId || !s || !e) return;
    lastSend = Date.now();
    void realtime.sendRuler(stageId, s.x, s.y, e.x, e.y, senderName(), rulerColor.value);
  }

  function scheduleSend() {
    const wait = RULER_SEND_MS - (Date.now() - lastSend);
    if (wait <= 0) { sendNow(); return; }
    if (pendingSend === null) pendingSend = setTimeout(sendNow, wait);
  }

  function startRuler(wx: number, wy: number, free = false) {
    rulerStart.value = snap(wx, wy, free);
  }

  // Called on every pointer move: extends the ruler and broadcasts it.
  function moveRuler(wx: number, wy: number, free = false) {
    if (!rulerMode.value || !rulerStart.value) return;
    const end = snap(wx, wy, free);
    if (rulerEnd.value && rulerEnd.value.x === end.x && rulerEnd.value.y === end.y) return;
    rulerEnd.value = end;
    scheduleSend();
  }

  // Called on pointer up (and when leaving the tool): broadcast a clear, then reset the local ruler.
  function endRuler() {
    if (pendingSend !== null) { clearTimeout(pendingSend); pendingSend = null; }
    if (!rulerStart.value) return;
    const stageId = map.currentStage?.id;
    if (stageId) void realtime.sendRuler(stageId, null, null, null, null, senderName(), rulerColor.value);
    rulerStart.value = null;
    rulerEnd.value = null;
  }

  /** Escape: leaves the ruler or the drawing tool (back to the hand). False when neither is on. */
  function exitTool(): boolean {
    if (!rulerMode.value && !drawingMode.value) return false;
    endRuler();
    rulerMode.value = false;
    drawingMode.value = false;
    return true;
  }

  return {
    rulerMode, rulerColor, rulerSvgData, remoteRulerSvgData, setRemoteRuler,
    startRuler, moveRuler, endRuler, exitTool,
    drawingMode, isDrawing, startDrawing, continueDrawing, finishDrawing,
    spawnRemoteStroke, strokesSvgData, currentStrokeSvgPoints,
  };
}
