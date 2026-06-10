import { ref, computed } from 'vue';

type RulerEntry = {
  senderName: string;
  senderColor: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
};

export interface RemoteRulerSvgData {
  senderId: string;
  senderName: string;
  senderColor: string;
  sx1: number;
  sy1: number;
  sx2: number;
  sy2: number;
  cells: number;
  stepDots: { x: number; y: number }[];
  midX: number;
  midY: number;
}

export function useSharedRuler(
  getPan: () => { x: number; y: number },
  getScale: () => number,
  getGridSize: () => number,
) {
  const _rulers = ref<Record<string, RulerEntry>>({});
  const _clearTimers: Record<string, ReturnType<typeof setTimeout>> = {};

  const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

  function setRemoteRuler(
    senderId: string,
    senderName: string,
    senderColor: string,
    fromX: number | null,
    fromY: number | null,
    toX: number | null,
    toY: number | null,
  ) {
    if (fromX === null || fromY === null || toX === null || toY === null) {
      _clearRuler(senderId);
      return;
    }
    const safeColor = HEX_COLOR.test(senderColor) ? senderColor : '#8b5cf6';
    if (_clearTimers[senderId]) clearTimeout(_clearTimers[senderId]);
    // Auto-clear if no update received for 3s (handles missed clear messages)
    _clearTimers[senderId] = setTimeout(() => _clearRuler(senderId), 3000);
    _rulers.value = { ..._rulers.value, [senderId]: { senderName, senderColor: safeColor, fromX, fromY, toX, toY } };
  }

  function _clearRuler(senderId: string) {
    clearTimeout(_clearTimers[senderId]);
    delete _clearTimers[senderId];
    const next = { ..._rulers.value };
    delete next[senderId];
    _rulers.value = next;
  }

  const remoteRulerSvgData = computed((): RemoteRulerSvgData[] => {
    const pan = getPan();
    const sc = getScale();
    const gridSize = getGridSize();
    return Object.entries(_rulers.value).map(([senderId, r]) => {
      const sx1 = pan.x + r.fromX * sc;
      const sy1 = pan.y + r.fromY * sc;
      const sx2 = pan.x + r.toX * sc;
      const sy2 = pan.y + r.toY * sc;
      const dx = r.toX - r.fromX;
      const dy = r.toY - r.fromY;
      const dist = Math.hypot(dx, dy);
      const cells = dist / gridSize;
      const stepDots: { x: number; y: number }[] = [];
      if (dist > 1) {
        const numSteps = Math.floor(cells);
        for (let i = 1; i <= numSteps; i++) {
          const t = (i * gridSize) / dist;
          stepDots.push({
            x: pan.x + (r.fromX + dx * t) * sc,
            y: pan.y + (r.fromY + dy * t) * sc,
          });
        }
      }
      return {
        senderId,
        senderName: r.senderName,
        senderColor: r.senderColor,
        sx1, sy1, sx2, sy2, cells, stepDots,
        midX: (sx1 + sx2) / 2,
        midY: (sy1 + sy2) / 2,
      };
    });
  });

  return { remoteRulerSvgData, setRemoteRuler };
}
