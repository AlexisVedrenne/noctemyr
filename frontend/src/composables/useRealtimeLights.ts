import { watch } from 'vue';
import { realtime } from 'src/boot/realtime';
import { LightSourceStore } from 'src/stores/lightSource';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

export function useRealtimeLights(
  getStageId: () => string | null,
  onTimeOfDayChanged?: (timeOfDay: number) => void,
) {
  const lightStore = LightSourceStore();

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

  function handleLightCreated(stageId: string, light: LightSourceDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    lightStore.onLightCreated(stageId, light);
  }

  function handleLightUpdated(stageId: string, light: LightSourceDto, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    lightStore.onLightUpdated(stageId, light);
  }

  function handleLightDeleted(stageId: string, lightId: string, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    lightStore.onLightDeleted(stageId, lightId);
  }

  function handleTimeOfDayChanged(stageId: string, timeOfDay: number, originClientId: string): void {
    if (originClientId === clientId) return;
    if (getStageId() !== stageId) return;
    onTimeOfDayChanged?.(timeOfDay);
  }

  realtime.setHandlers({
    onLightCreated: handleLightCreated,
    onLightUpdated: handleLightUpdated,
    onLightDeleted: handleLightDeleted,
    onTimeOfDayChanged: handleTimeOfDayChanged,
  });

  let lastStage: string | null = null;
  watch(
    () => getStageId(),
    async (stageId) => {
      if (stageId === lastStage) return;
      lastStage = stageId;
      if (stageId) await lightStore.fetchByStage(stageId);
    },
    { immediate: true },
  );
}
