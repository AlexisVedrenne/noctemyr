import { realtime } from 'src/boot/realtime';
import clientId from 'src/plugin/clientId';
import { LightSourceStore } from 'src/stores/lightSource';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';

export function useRealtimeLights(
  getStageId: () => string | null,
  onTimeOfDayChanged?: (timeOfDay: number) => void,
) {
  const lightStore = LightSourceStore();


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

}
