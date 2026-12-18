import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import session from 'src/plugin/localStorage';
import { CampaignStore } from 'src/stores/campaign';
import { playerColor, playerName } from 'src/utils/playerColor';

export interface RemoteCursor {
  userId: string;
  name: string;
  color: string;
  /** Target point of the level (world coordinates); the overlay glides towards it. */
  x: number;
  y: number;
  /** performance.now() of the last move: the cursor fades out after a while without moving. */
  movedAt: number;
}

/** One send every 50 ms at most (20 Hz), plus the last position when the mouse stops. */
const SEND_INTERVAL_MS = 50;
const STORAGE_KEY = 'noctaris:show-cursors';

function readShowCursors(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) !== 'false'; } catch { return true; }
}

/**
 * Live cursors of the other members on the level (like Foundry). Ours is sent while the mouse is
 * over the map itself (not over the interface), cleared when it leaves, when the window loses the
 * focus and when the level changes. Showing the others can be turned off on this device.
 */
export function useLiveCursors(opts: {
  getStageId: () => string | null | undefined;
  getContainer: () => HTMLElement | null;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
}) {
  const campaign = CampaignStore();
  const cursors = ref<RemoteCursor[]>([]);
  const showCursors = ref(readShowCursors());

  function toggleCursors() {
    showCursors.value = !showCursors.value;
    try { localStorage.setItem(STORAGE_KEY, String(showCursors.value)); } catch { /* private mode */ }
  }

  // ── Sending ──────────────────────────────────────────────────────────
  let lastSent = 0;
  let pending: { x: number; y: number } | null = null;
  let trailing: ReturnType<typeof setTimeout> | null = null;
  let onMap = false;
  let sentStageId: string | null = null;

  function flush() {
    trailing = null;
    const stageId = opts.getStageId();
    if (!pending || !stageId) return;
    lastSent = performance.now();
    sentStageId = stageId;
    realtime.sendCursor(stageId, pending.x, pending.y);
    pending = null;
  }

  function clearMine() {
    if (trailing) { clearTimeout(trailing); trailing = null; }
    pending = null;
    onMap = false;
    if (sentStageId) realtime.sendCursor(sentStageId, null, null);
    sentStageId = null;
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    // Over the interface (bars, panels, menus) the cursor is not on the map; door buttons, markers… are.
    const overMap = (e.target as Element | null)?.closest?.('.sg-hud, .q-menu, .q-dialog') == null;
    if (!overMap) {
      if (onMap) clearMine();
      return;
    }
    onMap = true;
    pending = opts.screenToWorld(e.clientX, e.clientY);
    const wait = SEND_INTERVAL_MS - (performance.now() - lastSent);
    if (wait <= 0) flush();
    else trailing ??= setTimeout(flush, wait);
  }

  function onLeave() { if (onMap) clearMine(); }

  let container: HTMLElement | null = null;
  onMounted(() => {
    container = opts.getContainer();
    container?.addEventListener('pointermove', onPointerMove, { passive: true });
    container?.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
  });
  onBeforeUnmount(() => {
    container?.removeEventListener('pointermove', onPointerMove);
    container?.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    clearMine();
  });

  // Another level: our cursor leaves the old one, theirs are no longer ours to show.
  watch(() => opts.getStageId(), (next, prev) => {
    if (prev && prev !== next) {
      if (sentStageId === prev) clearMine();
      cursors.value = [];
    }
  });

  // ── Receiving ────────────────────────────────────────────────────────
  function onCursorMoved(stageId: string, userId: string, x: number | null, y: number | null) {
    if (stageId !== opts.getStageId() || userId === session.getUser()?.id) return;
    if (x === null || y === null) {
      cursors.value = cursors.value.filter((c) => c.userId !== userId);
      return;
    }
    const existing = cursors.value.find((c) => c.userId === userId);
    if (existing) {
      existing.x = x;
      existing.y = y;
      existing.movedAt = performance.now();
      return;
    }
    cursors.value = [...cursors.value, {
      userId,
      name: playerName(campaign.currentPlayers, userId),
      color: playerColor(campaign.currentPlayers, userId),
      x, y, movedAt: performance.now(),
    }];
  }

  // Colour or pseudo changed in the campaign settings: refresh the labels.
  watch(() => campaign.currentPlayers, (players) => {
    for (const c of cursors.value) {
      c.name = playerName(players, c.userId);
      c.color = playerColor(players, c.userId);
    }
  });

  realtime.setHandlers({
    onCursorMoved,
    onUserDisconnected: (_campaignId, userId) => {
      cursors.value = cursors.value.filter((c) => c.userId !== userId);
    },
  });

  return { cursors, showCursors, toggleCursors };
}
