import { ref, watch } from 'vue';
import { useRealtimeLights } from 'src/composables/realtime/useRealtimeLights';
import { MapStore } from 'src/stores/map';

/** Hour of the current level, followed live. */
export function useTimeOfDay() {
  const map = MapStore();
  const timeOfDay = ref<number>(map.currentStage?.timeOfDay ?? 12);
  watch(() => map.currentStage?.timeOfDay, (t) => { if (t !== undefined) timeOfDay.value = t; }, { immediate: true });
  // The level too (not just the map): the bar's clock and the companion read it.
  useRealtimeLights(() => map.currentStage?.id ?? null, (t) => {
    timeOfDay.value = t;
    if (map.currentStage) map.patchStageTimeOfDay(map.currentStage.id, t);
  });
  return timeOfDay;
}
