<template>
  <div v-if="isMJ" class="daynight-panel">
    <div class="panel-header">
      <q-icon :name="timeIcon" size="13px" class="time-icon" />
      <span class="time-label">{{ formatTime(localTime) }}</span>
    </div>
    <q-slider
      :model-value="localTime"
      :min="0" :max="24" :step="0.25"
      dark color="amber-6"
      class="time-slider"
      @update:model-value="onSliderChange"
    />
    <div class="time-btns">
      <button class="time-btn" type="button" @click="adjustTime(-1)">−1h</button>
      <button class="time-btn" type="button" @click="adjustTime(-0.25)">−15m</button>
      <button class="time-btn" type="button" @click="adjustTime(0.25)">+15m</button>
      <button class="time-btn" type="button" @click="adjustTime(1)">+1h</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { MapStore } from 'src/stores/map';
import { api } from 'src/boot/axios';

defineProps<{
  isMJ: boolean;
}>();

const mapStore = MapStore();
const localTime = ref(mapStore.currentStage?.timeOfDay ?? 12);

watch(
  () => mapStore.currentStage?.timeOfDay,
  (t) => { if (t !== undefined) localTime.value = t; },
);

const timeIcon = computed(() => {
  const h = localTime.value;
  if (h >= 6  && h < 8)  return 'mdi-weather-sunset-up';
  if (h >= 8  && h < 17) return 'wb_sunny';
  if (h >= 17 && h < 20) return 'mdi-weather-sunset-down';
  return 'dark_mode';
});

let timeDebounce: ReturnType<typeof setTimeout> | null = null;

function onSliderChange(v: number | null) {
  if (v === null) return;
  localTime.value = v;
  const stageId = mapStore.currentStage?.id;
  if (!stageId) return;
  mapStore.patchStageTimeOfDay(stageId, v);
  if (timeDebounce) clearTimeout(timeDebounce);
  timeDebounce = setTimeout(() => {
    void api.put(`map/stage/${stageId}/time`, { timeOfDay: v });
    timeDebounce = null;
  }, 400);
}

function adjustTime(delta: number) {
  onSliderChange(Math.max(0, Math.min(24, localTime.value + delta)));
}

function formatTime(h: number): string {
  const hours = Math.floor(h) % 24;
  const mins  = Math.round((h % 1) * 60);
  return `${String(hours).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
}
</script>

<style scoped lang="scss">
.daynight-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 10px 8px;
  background: rgba(13, 12, 30, 0.90);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border: 1px solid rgba(245, 158, 11, 0.22);
  border-radius: 12px;
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.04);
  width: 148px;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 5px;
}

.time-icon { color: #F59E0B; }

.time-label {
  font-family: 'Inter', monospace;
  font-size: 12px;
  font-weight: 600;
  color: rgba(245, 158, 11, 0.90);
  letter-spacing: 0.03em;
}

.time-slider { padding: 0 2px; }

.time-btns {
  display: flex;
  gap: 3px;
}

.time-btn {
  flex: 1;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.18);
  border-radius: 5px;
  color: rgba(245, 158, 11, 0.65);
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 500;
  padding: 3px 0;
  cursor: pointer;
  transition: background 120ms, color 120ms;

  &:hover { background: rgba(245, 158, 11, 0.16); color: #F59E0B; }
}
</style>
