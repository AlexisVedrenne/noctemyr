import { ref, reactive } from 'vue';
import { realtime } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';

export interface ActivePing {
  id: string;
  x: number;
  y: number;
  senderName: string;
  color: string;
}

const PING_COLORS = ['#f59e0b', '#10b981', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c'];

function pingColorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
  return PING_COLORS[h % PING_COLORS.length] ?? PING_COLORS[0]!;
}

export function usePingSystem(
  getStageId: () => string | null | undefined,
  getPan: () => { x: number; y: number },
  getScale: () => number,
) {
  const activePings = ref<ActivePing[]>([]);

  const _ping = reactive({
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    viewportEl: null as HTMLElement | null,
    timer: null as ReturnType<typeof setTimeout> | null,
  });

  function spawnPing(x: number, y: number, senderName: string) {
    const id = crypto.randomUUID();
    activePings.value.push({ id, x, y, senderName, color: pingColorFor(senderName) });
    setTimeout(() => {
      activePings.value = activePings.value.filter((p) => p.id !== id);
    }, 2500);
  }

  function _firePing() {
    const viewport = _ping.viewportEl;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const pan = getPan();
    const scale = getScale();
    const worldX = (_ping.curX - rect.left - pan.x) / scale;
    const worldY = (_ping.curY - rect.top - pan.y) / scale;
    const stageId = getStageId();
    const senderName = session.getUser()?.pseudo ?? session.getUser()?.email ?? 'Anonyme';
    if (stageId && senderName) {
      spawnPing(worldX, worldY, senderName);
      void realtime.sendPing(stageId, worldX, worldY, senderName);
    }
  }

  function startPingTimer(clientX: number, clientY: number, viewportEl: HTMLElement) {
    _ping.startX = _ping.curX = clientX;
    _ping.startY = _ping.curY = clientY;
    _ping.viewportEl = viewportEl;
    _ping.timer = setTimeout(() => {
      _ping.timer = null;
      _firePing();
    }, 1000);
  }

  function updatePing(clientX: number, clientY: number) {
    _ping.curX = clientX;
    _ping.curY = clientY;
    if (_ping.timer !== null && Math.hypot(clientX - _ping.startX, clientY - _ping.startY) > 20) {
      cancelPing();
    }
  }

  function cancelPing() {
    if (_ping.timer !== null) {
      clearTimeout(_ping.timer);
      _ping.timer = null;
    }
  }

  return { activePings, spawnPing, startPingTimer, updatePing, cancelPing };
}
