<template>
  <div v-if="isMJ" class="weather-panel">
    <div class="panel-header">
      <q-icon :name="currentOption.icon" size="13px" class="weather-icon" />
      <span class="weather-label">{{ currentOption.label }}</span>
      <span v-if="synced" class="sync-badge" role="note" :aria-label="$t('game.weather.synced')">
        <q-icon name="mdi-link-variant" size="12px" />
        <q-tooltip :delay="300">{{ $t('game.weather.synced') }}</q-tooltip>
      </span>
    </div>

    <!-- Type pills grid -->
    <div class="weather-grid">
      <button
        v-for="opt in OPTIONS"
        :key="opt.value"
        class="weather-btn"
        :class="{ 'weather-btn--active': localType === opt.value }"
        :aria-label="opt.label"
        :aria-pressed="localType === opt.value"
        type="button"
        @click="setType(opt.value)"
      >
        <q-icon :name="opt.icon" size="14px" />
        <q-tooltip :delay="300">{{ opt.label }}</q-tooltip>
      </button>
    </div>

    <!-- Controls (hidden when none) -->
    <template v-if="localType !== 'none'">
      <div class="intensity-row">
        <span class="intensity-label">{{ $t('game.weather.intensityLabel') }}</span>
        <span class="intensity-val">{{ Math.round(localIntensity * 100) }}%</span>
      </div>
      <q-slider
        :model-value="localIntensity"
        :min="0" :max="1" :step="0.05"
        dark color="deep-purple-3"
        class="intensity-slider"
        @update:model-value="setIntensity"
      />

      <!-- Wind direction compass -->
      <div class="direction-label">{{ $t('game.weather.directionLabel') }}</div>
      <div class="compass-grid">
        <button
          v-for="dir in DIRECTIONS"
          :key="dir.angle ?? 'reset'"
          class="compass-btn"
          :class="{
            'compass-btn--active': dir.angle !== null && localWindAngle === dir.angle,
            'compass-btn--reset':  dir.angle === null && localWindAngle === null,
          }"
          :aria-label="dir.label"
          type="button"
          @click="dir.angle !== null ? setWindAngle(dir.angle) : resetWindAngle()"
        >
          <q-icon :name="dir.icon" size="11px" />
          <q-tooltip :delay="300">{{ dir.label }}</q-tooltip>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { WeatherType } from 'src/pixi/WeatherLayer';

const { t } = useI18n();

defineProps<{ isMJ: boolean }>();

const OPTIONS = computed<{ value: WeatherType; label: string; icon: string }[]>(() => [
  { value: 'none',       label: t('game.weather.none'),      icon: 'mdi-weather-sunny' },
  { value: 'rain_light', label: t('game.weather.rainLight'), icon: 'mdi-weather-rainy' },
  { value: 'rain_heavy', label: t('game.weather.rainHeavy'), icon: 'mdi-weather-pouring' },
  { value: 'storm',      label: t('game.weather.storm'),     icon: 'mdi-weather-lightning-rainy' },
  { value: 'fog',        label: t('game.weather.fog'),       icon: 'mdi-weather-fog' },
  { value: 'wind',       label: t('game.weather.wind'),      icon: 'mdi-weather-windy' },
  { value: 'snow',       label: t('game.weather.snow'),      icon: 'mdi-weather-snowy' },
  { value: 'blizzard',   label: t('game.weather.blizzard'),  icon: 'mdi-weather-snowy-heavy' },
  { value: 'sandstorm',  label: t('game.weather.sandstorm'), icon: 'mdi-weather-dust' },
  { value: 'ash',        label: t('game.weather.ash'),       icon: 'mdi-fire' },
]);

// 3×3 compass grid — null = reset to type default
const DIRECTIONS = computed<{ angle: number | null; icon: string; label: string }[]>(() => [
  { angle: -135, icon: 'mdi-arrow-top-left',     label: t('game.weather.dirNW') },
  { angle:  180, icon: 'mdi-arrow-up',           label: t('game.weather.dirN') },
  { angle:  135, icon: 'mdi-arrow-top-right',    label: t('game.weather.dirNE') },
  { angle:  -90, icon: 'mdi-arrow-left',         label: t('game.weather.dirW') },
  { angle: null, icon: 'mdi-restore',            label: t('game.weather.dirDefault') },
  { angle:   90, icon: 'mdi-arrow-right',        label: t('game.weather.dirE') },
  { angle:  -45, icon: 'mdi-arrow-bottom-left',  label: t('game.weather.dirSW') },
  { angle:    0, icon: 'mdi-arrow-down',         label: t('game.weather.dirS') },
  { angle:   45, icon: 'mdi-arrow-bottom-right', label: t('game.weather.dirSE') },
]);

const mapStore = MapStore();
const campaignStore = CampaignStore();
/** Weather shared by every level of the map. */
const synced = computed(() => !!mapStore.currentMap?.syncWeather);

const localType      = ref<WeatherType>((mapStore.currentStage?.weatherType as WeatherType) ?? 'none');
const localIntensity = ref(mapStore.currentStage?.weatherIntensity ?? 0.5);
const localWindAngle = ref<number | null>(mapStore.currentStage?.weatherWindAngle ?? null);

watch(() => mapStore.currentStage?.weatherType,      (v) => { if (v !== undefined) localType.value = v as WeatherType; });
watch(() => mapStore.currentStage?.weatherIntensity, (v) => { if (v !== undefined) localIntensity.value = v; });
watch(() => mapStore.currentStage?.weatherWindAngle, (v) => { localWindAngle.value = v ?? null; });

const currentOption = computed(
  () => OPTIONS.value.find((o) => o.value === localType.value) ?? OPTIONS.value[0]!,
);

let debounce: ReturnType<typeof setTimeout> | null = null;

function pushToServer() {
  const stage = mapStore.currentStage;
  if (!stage) return;
  mapStore.patchStageWeather(stage.id, localType.value, localIntensity.value, localWindAngle.value);
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => {
    debounce = null;
    // The level as it is now (not when the first change started), with the new weather.
    const latest = mapStore.currentStage ?? stage;
    api.put('map/stage/save/config', {
      ...latest,
      weatherType: localType.value,
      weatherIntensity: localIntensity.value,
      weatherWindAngle: localWindAngle.value,
    }).catch(async (e: unknown) => {
      // Not saved: say so and show the weather the players really have.
      notify.errorNotify(apiErrorMessage(e));
      if (campaignStore.currentCampaignId) await mapStore.fetchAll(campaignStore.currentCampaignId);
    });
  }, 300);
}

function setType(type: WeatherType) {
  localType.value = type;
  // Reset angle to type default when switching type
  localWindAngle.value = null;
  pushToServer();
}

function setIntensity(v: number | null) {
  if (v === null) return;
  localIntensity.value = v;
  pushToServer();
}

function setWindAngle(angle: number) {
  localWindAngle.value = angle;
  pushToServer();
}

function resetWindAngle() {
  localWindAngle.value = null;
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
.sync-badge {
  display: inline-flex;
  align-items: center;
  margin-left: auto;
  color: #A5B4FC;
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

.intensity-label,
.direction-label {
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

/* 3×3 compass */
.compass-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
}

.compass-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  min-width: 0;
  box-sizing: border-box;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 5px;
  color: rgba(167, 139, 250, 0.40);
  cursor: pointer;
  transition: background 120ms, color 120ms, border-color 120ms;

  &:hover {
    background: rgba(99, 102, 241, 0.16);
    color: #A78BFA;
    border-color: rgba(167, 139, 250, 0.30);
  }

  &--active {
    background: rgba(99, 102, 241, 0.28);
    border-color: rgba(167, 139, 250, 0.60);
    color: #C4B5FD;
  }

  &--reset {
    background: rgba(99, 102, 241, 0.14);
    border-color: rgba(167, 139, 250, 0.35);
    color: rgba(167, 139, 250, 0.65);
  }
}
</style>
