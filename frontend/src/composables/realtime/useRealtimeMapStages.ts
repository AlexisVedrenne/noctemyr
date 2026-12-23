import { watch } from 'vue';
import { api } from 'src/boot/axios';
import { realtime } from 'src/boot/realtime';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

type MapStoreApi = {
  maps: MapDto[];
};

/**
 * Keeps the levels of the map list up to date: realtime StageUpdated for any level of the list,
 * and the level read again when the view arrives on it. A change made while the page looked at
 * another level (a map's weather / day-night sync, the GM's settings) was only announced to that
 * level's group: without this, a player taking the stairs found the level as it was when the page
 * opened (bug of the second session: synced weather missing on another level).
 */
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

  // Realtime updates received per level: a read that started before one is older, it is dropped.
  const received = new Map<string, number>();

  realtime.setHandlers({
    // Any level of the list: a map's weather / day-night sync also updates the levels not shown.
    onStageUpdated: (stageId, stage /*, originClientId */) => {
      received.set(stageId, (received.get(stageId) ?? 0) + 1);
      patchStage(stageId, stage);
    },
  });

  // The view arrives on another level (stairs, the GM's level menu, the players sent elsewhere):
  // read it again. Not at the first one, which the page has just loaded with the whole list.
  watch(getStageId, (stageId, previous) => {
    if (!stageId || previous === undefined || stageId === previous) return;
    const seen = received.get(stageId) ?? 0;
    api.get<MapStageDto>(`map/stage/${stageId}`)
      .then((res) => { if ((received.get(stageId) ?? 0) === seen) patchStage(stageId, res.data); })
      .catch(() => { /* the copy of the list stays; realtime events keep coming */ });
  }, { immediate: true });
}
