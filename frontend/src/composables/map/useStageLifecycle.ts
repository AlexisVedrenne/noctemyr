import { ref, watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { WallStore } from 'src/stores/wall';
import { LightSourceStore } from 'src/stores/lightSource';
import { MapPinStore } from 'src/stores/mapPin';

/**
 * Stage lifecycle on the game page: loading overlay, stage switch (snapshot request + pins +
 * fit view), StageSnapshot handler, and the player's automatic token selection.
 *
 * ⚠️ Call it at the position of the former stage-switch watcher (right before onMounted):
 * watchers on `currentStage.id` keep their registration order.
 */
export function useStageLifecycle(
  isMJ: () => boolean,
  getCurrentUserId: () => string | null,
  getCanvasEl: () => HTMLElement | null,
  centerOn: (x: number, y: number, vw: number, vh: number) => void,
  fitView: (vw: number, vh: number) => void,
) {
  const map = MapStore();
  const tokenStore = TokenStore();
  const wallStore = WallStore();
  const lightSourceStore = LightSourceStore();
  const pinStore = MapPinStore();

  const stageLoading = ref(true);
  let stageReadyTimeout: ReturnType<typeof setTimeout> | null = null;

  // Stage snapshot — tokens + walls + lights en un seul event SignalR
  realtime.setHandlers({
    onStageSnapshot: (stageId, payload) => {
      tokenStore.replaceStageTokens(stageId, payload.tokens);
      wallStore.setByStage(stageId, payload.walls);
      lightSourceStore.setByStage(stageId, payload.lights);
      autoSelectPlayerToken(stageId);
      const myToken = payload.tokens.find((t) => t.character?.owner?.id === getCurrentUserId());
      if (myToken) {
        const vw = getCanvasEl()?.clientWidth ?? window.innerWidth;
        const vh = getCanvasEl()?.clientHeight ?? window.innerHeight;
        centerOn(myToken.positionX, myToken.positionY, vw, vh);
      }
    },
  });

  function autoSelectPlayerToken(stageId: string) {
    if (isMJ()) return;
    const owned = (tokenStore.tokensByStage[stageId] ?? []).find(
      (t) => t.character?.owner?.id === getCurrentUserId(),
    );
    if (owned) tokenStore.select(stageId, owned.id);
  }

  function handleSmartDeselect() {
    const stageId = map.currentStage?.id;
    if (!stageId || isMJ()) { tokenStore.deselect(); return; }
    autoSelectPlayerToken(stageId);
  }

  function onStageReady(): void {
    if (stageReadyTimeout) {
      clearTimeout(stageReadyTimeout);
      stageReadyTimeout = null;
    }
    stageLoading.value = false;
  }

  // Stage switch: reload tokens/walls/lights via snapshot + pins via REST + re-center
  // Watch currentStage?.id so it fires on map change AND stage level change atomically
  watch(
    () => map.currentStage?.id,
    async (newStageId) => {
      stageLoading.value = true;
      if (stageReadyTimeout) clearTimeout(stageReadyTimeout);
      stageReadyTimeout = setTimeout(() => {
        stageLoading.value = false;
        stageReadyTimeout = null;
      }, 8000);
      if (newStageId) {
        void realtime.requestStageSnapshot(newStageId);
        await pinStore.fetchByStage(newStageId);
      }
      const vw = getCanvasEl()?.clientWidth ?? window.innerWidth;
      const vh = getCanvasEl()?.clientHeight ?? window.innerHeight;
      fitView(vw, vh);
    },
  );

  function clearStageReadyTimeout(): void {
    if (stageReadyTimeout) clearTimeout(stageReadyTimeout);
  }

  return { stageLoading, onStageReady, handleSmartDeselect, clearStageReadyTimeout };
}
