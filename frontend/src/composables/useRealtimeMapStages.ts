import { realtime } from 'src/boot/realtime';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { onBeforeUnmount, watch } from 'vue';

type MapStoreApi = {
  maps: MapDto[];
};

export function useRealtimeStageUpdates(getStageId: () => string | null, mapStore: MapStoreApi) {
  function patchStage(stageId: string, next: MapStageDto) {
    try {
      for (const m of mapStore.maps) {
        const arr = m.stages || [];
        const idx = arr.findIndex((s: MapStageDto) => s.id === stageId);
        if (idx >= 0) {
          const updated = { ...arr[idx], ...next } as MapStageDto;
          m.stages = arr.slice();
          m.stages[idx] = updated;
          break;
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  realtime.setHandlers({
    onStageUpdated: (stageId, stage /*, originClientId */) => {
      const current = getStageId();
      if (current !== stageId) return;
      patchStage(stageId, stage);
    },
  });

  // Joining the stage group is handled elsewhere (useRealtimeTokens)
  // We keep this composable lean.

  // If desired, ensure we react to stage changes (no-op here, but kept for symmetry)
  // let last: string | null = null;
  watch(
    getStageId,
    () => {
      // console.log('Stage changed to', getStageId());
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    // no-op
  });
}
