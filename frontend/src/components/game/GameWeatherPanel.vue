<template>
  <div v-if="isMJ" class="weather-panel">
    <div class="panel-header">
      <q-icon :name="currentOption.icon" size="13px" class="weather-icon" />
      <span class="weather-label">{{ currentOption.label }}</span>
    </div>

    <!-- Type pills grid -->
    <div class="weather-grid">
      <button
        v-for="opt in OPTIONS"
        :key="opt.value"
        class="weather-btn"
        :class="{ 'weather-btn--active': localType === opt.value }"
        :title="opt.label"
        type="button"
        @click="setType(opt.value)"
      >
        <q-icon :name="opt.icon" size="14px" />
      </button>
    </div>

    <!-- Intensity slider (hidden when none) -->
    <template v-if="localType !== 'none'">
      <div class="intensity-row">
        <span class="intensity-label">Intensité</span>
        <span class="intensity-val">{{ Math.round(localIntensity * 100) }}%</span>
      </div>
      <q-slider
        :model-value="localIntensity"
        :min="0" :max="1" :step="0.05"
        dark color="deep-purple-3"
        class="intensity-slider"
        @update:model-value="setIntensity"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { MapStore } from 'src/stores/map';
import { api } from 'src/boot/axios';
import type { WeatherType } from 'src/pixi/WeatherLayer';

defineProps<{ isMJ: boolean }>();

const OPTIONS: { value: WeatherType; label: string; icon: string }[] = [
  { value: 'none',      label: 'Aucun',             icon: 'mdi-weather-sunny' },
  { value: 'rain_light',label: 'Pluie légère',       icon: 'mdi-weather-rainy' },
  { value: 'rain_heavy',label: 'Pluie forte',        icon: 'mdi-weather-pouring' },
  { value: 'storm',     label: 'Orage',              icon: 'mdi-weather-lightning-rainy' },
  { value: 'fog',       label: 'Brouillard',         icon: 'mdi-weather-fog' },
  { value: 'wind',      label: 'Vent',               icon: 'mdi-weather-windy' },
  { value: 'snow',      label: 'Neige',              icon: 'mdi-weather-snowy' },
  { value: 'blizzard',  label: 'Blizzard',           icon: 'mdi-weather-snowy-heavy' },
  { value: 'sandstorm', label: 'Tempête de sable',   icon: 'mdi-weather-dust' },
  { value: 'ash',       label: 'Cendres',            icon: 'mdi-fire' },
];

const mapStore = MapStore();

const localType      = ref<WeatherType>((mapStore.currentStage?.weatherType as WeatherType) ?? 'none');
const localIntensity = ref(mapStore.currentStage?.weatherIntensity ?? 0.5);

watch(
  () => mapStore.currentStage?.weatherType,
  (v) => { if (v !== undefined) localType.value = v as WeatherType; },
);
watch(
  () => mapStore.currentStage?.weatherIntensity,
  (v) => { if (v !== undefined) localIntensity.value = v; },
);

const currentOption = computed(
  () => OPTIONS.find((o) => o.value === localType.value) ?? OPTIONS[0]!,
);

let debounce: ReturnType<typeof setTimeout> | null = null;

function pushToServer() {
  const stageId = mapStore.currentStage?.id;
  if (!stageId) return;
  mapStore.patchStageWeather(stageId, localType.value, localIntensity.value);
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => {
    void api.put(`map/stage/${stageId}/weather`, {
      weatherType: localType.value,
      weatherIntensity: localIntensity.value,
    });
    debounce = null;
  }, 300);
}

function setType(type: WeatherType) {
  localType.value = type;
  pushToServer();
}

function setIntensity(v: number | null) {
  if (v === null) return;
  localIntensity.value = v;
  pushToServer();
}
</script>

<style scoped lang="scss">
.weather-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 10px 8px;
  background: rgba(20, 17, 56, 0.88);
  backdrop-filter: blur(16px) saturate(1.4);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 12px;
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.05);
  width: 148px;
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 5px;
}

.weather-icon { color: #A78BFA; }

.weather-label {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.90);
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100px;
}

/* 5 columns × 2 rows */
.weather-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 3px;
}

.weather-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  min-width: 0;
  box-sizing: border-box;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(167, 139, 250, 0.14);
  border-radius: 6px;
  color: rgba(167, 139, 250, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms, border-color 120ms;

  &:hover {
    background: rgba(99, 102, 241, 0.18);
    color: #A78BFA;
    border-color: rgba(167, 139, 250, 0.35);
  }

  &--active {
    background: rgba(99, 102, 241, 0.25);
    border-color: rgba(167, 139, 250, 0.55);
    color: #C4B5FD;
  }
}

.intensity-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.intensity-label {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  color: rgba(165, 180, 252, 0.55);
}

.intensity-val {
  font-family: 'Inter', monospace;
  font-size: 10px;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.85);
  font-variant-numeric: tabular-nums;
}

.intensity-slider { padding: 0 2px; }
</style>
