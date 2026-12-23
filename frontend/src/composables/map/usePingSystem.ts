import { ref } from 'vue';
import { realtime, type PingKind } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';
import { CampaignStore } from 'src/stores/campaign';
import { playerColor } from 'src/utils/playerColor';
import { usePingSound } from '../audio/usePingSound';

export interface ActivePing {
  id: string;
  /** Point of the level (world coordinates). */
  x: number;
  y: number;
  senderName: string;
  color: string;
  kind: PingKind;
}

/** Hold time before the ping goes off (Foundry-like long press, short enough to feel instant). */
export const PING_HOLD_MS = 450;
/** How long a ping stays on screen. */
export const PING_LIFE_MS = 2200;
/** Moving further than this while holding = a drag (pan), not a ping. */
const PING_MOVE_TOLERANCE = 12;

/** Gauge shown under the cursor while the button is held (screen coordinates in the map container). */
export interface PingCharge {
  x: number;
  y: number;
  kind: PingKind;
  color: string;
}

function kindFrom(e: MouseEvent, isMJ: boolean): PingKind {
  if (e.altKey) return 'alert';
  if (e.shiftKey && isMJ) return 'focus';
  return 'ping';
}

/**
 * Pings: hold the left button on the map. A gauge fills under the cursor, then the ping goes off for
 * everyone on the level, in the sender's colour. Alt = alert, Shift (GM) = every screen centres on it.
 */
export function usePingSystem(opts: {
  getStageId: () => string | null | undefined;
  getContainer: () => HTMLElement | null;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  isMJ: () => boolean;
  /** A GM's focus ping arrived: centre the map on it. */
  onFocus: (x: number, y: number) => void;
}) {
  const campaignStore = CampaignStore();
  const { playPingSound } = usePingSound();
  const activePings = ref<ActivePing[]>([]);
  const charge = ref<PingCharge | null>(null);

  let startX = 0;
  let startY = 0;
  let curX = 0;
  let curY = 0;
  let kind: PingKind = 'ping';
  let timer: ReturnType<typeof setTimeout> | null = null;

  function spawnPing(x: number, y: number, senderName: string, senderId: string | null | undefined, pingKind: PingKind = 'ping') {
    const id = crypto.randomUUID();
    const color = playerColor(campaignStore.currentPlayers, senderId);
    activePings.value = [...activePings.value, { id, x, y, senderName, color, kind: pingKind }];
    playPingSound(pingKind);
    setTimeout(() => {
      activePings.value = activePings.value.filter((p) => p.id !== id);
    }, PING_LIFE_MS);
  }

  /** Ping received from the hub (our own is already shown). */
  function receivePing(x: number, y: number, senderName: string, senderId: string, pingKind: PingKind) {
    spawnPing(x, y, senderName, senderId, pingKind);
    if (pingKind === 'focus') opts.onFocus(x, y);
  }

  function myColor(): string {
    return playerColor(campaignStore.currentPlayers, session.getUser()?.id);
  }

  function setCharge() {
    const rect = opts.getContainer()?.getBoundingClientRect();
    if (!rect) return;
    charge.value = { x: curX - rect.left, y: curY - rect.top, kind, color: kind === 'alert' ? '#ef4444' : myColor() };
  }

  function fire() {
    timer = null;
    charge.value = null;
    const stageId = opts.getStageId();
    if (!stageId) return;
    const user = session.getUser();
    const { x, y } = opts.screenToWorld(curX, curY);
    spawnPing(x, y, user?.pseudo ?? user?.email ?? '', user?.id, kind);
    void realtime.sendPing(stageId, x, y, kind);
  }

  function startPingTimer(e: MouseEvent) {
    cancelPing();
    startX = curX = e.clientX;
    startY = curY = e.clientY;
    kind = kindFrom(e, opts.isMJ());
    setCharge();
    timer = setTimeout(fire, PING_HOLD_MS);
  }

  function updatePing(e: MouseEvent) {
    if (timer === null) return;
    curX = e.clientX;
    curY = e.clientY;
    if (Math.hypot(curX - startX, curY - startY) > PING_MOVE_TOLERANCE) {
      cancelPing();
      return;
    }
    const next = kindFrom(e, opts.isMJ());
    if (next !== kind) { kind = next; setCharge(); }
  }

  function cancelPing() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    charge.value = null;
  }

  return { activePings, charge, spawnPing, receivePing, startPingTimer, updatePing, cancelPing };
}
