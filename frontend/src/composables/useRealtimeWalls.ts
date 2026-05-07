import { watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { WallStore } from 'src/stores/wall';
import type { WallDto } from 'src/interfaces/api/map/wallDto';

export function useRealtimeWalls(getStageId: () => string | null) {
  const wallStore = WallStore();

  const clientKey = 'noctaris-client-id';
  function getClientId(): string {
    let id = localStorage.getItem(clientKey);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(clientKey, id);
    }
    return id;
  }
  const clientId = getClientId();

  function handleWallCreated(stageId: string, wall: WallDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    wallStore.onWallCreated(stageId, wall);
  }

  function handleWallUpdated(stageId: string, wall: WallDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    wallStore.onWallUpdated(stageId, wall);
  }

  function handleWallDeleted(stageId: string, wallId: string, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    wallStore.onWallDeleted(stageId, wallId);
  }

  realtime.setHandlers({
    onWallCreated: handleWallCreated,
    onWallUpdated: handleWallUpdated,
    onWallDeleted: handleWallDeleted,
  });

  // On stage change, fetch walls for new stage
  let lastStage: string | null = null;
  watch(
    () => getStageId(),
    async (stageId) => {
      if (stageId === lastStage) return;
      lastStage = stageId;
      if (stageId) await wallStore.fetchByStage(stageId);
    },
    { immediate: true },
  );

}
