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
        <q-icon :name="opt.icon" size="18px" />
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
        dark color="primary"
        class="intensity-slider"
        :aria-label="$t('game.weather.intensityLabel')"
        @update:model-value="setIntensity"
      />
    </template>

    <!-- Clouds: shadows drifting across the map, independent of the weather type -->
    <div class="clouds">
      <div class="clouds-head">
        <q-icon name="mdi-weather-cloudy" size="14px" class="weather-icon" />
        <span class="clouds-title">{{ $t('game.weather.cloudsTitle') }}</span>
        <q-icon name="mdi-information-outline" size="13px" class="clouds-info" :aria-label="$t('game.weather.cloudsHint')">
          <q-tooltip :delay="300" max-width="240px">{{ $t('game.weather.cloudsHint') }}</q-tooltip>
        </q-icon>
      </div>
      <div class="intensity-row">
        <span class="intensity-label">{{ $t('game.weather.cloudDensity') }}</span>
        <span class="intensity-val">{{ localCloudDensity > 0 ? `${Math.round(localCloudDensity * 100)}%` : $t('game.weather.cloudsNone') }}</span>
      </div>
      <q-slider
        :model-value="localCloudDensity"
        :min="0" :max="1" :step="0.05"
        dark color="primary"
        class="intensity-slider cloud-density"
        :aria-label="$t('game.weather.cloudDensity')"
        @update:model-value="setCloudDensity"
      />
      <template v-if="localCloudDensity > 0">
        <div class="intensity-row">
          <span class="intensity-label">{{ $t('game.weather.cloudSpeed') }}</span>
          <span class="intensity-val">{{ Math.round(localCloudSpeed * 100) }}%</span>
        </div>
        <q-slider
          :model-value="localCloudSpeed"
          :min="0" :max="1" :step="0.05"
          dark color="primary"
          class="intensity-slider cloud-speed"
          :aria-label="$t('game.weather.cloudSpeed')"
          @update:model-value="setCloudSpeed"
        />
      </template>
    </div>

    <!-- Wind direction compass (weather and clouds) -->
    <template v-if="localType !== 'none' || localCloudDensity > 0">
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
          <q-icon :name="dir.icon" size="14px" />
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
import type { WeatherType } from 'src/pixi/weather/weatherTypes';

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
const localCloudDensity = ref(mapStore.currentStage?.cloudDensity ?? 0);
const localCloudSpeed = ref(mapStore.currentStage?.cloudSpeed ?? 0.5);

watch(() => mapStore.currentStage?.weatherType,      (v) => { if (v !== undefined) localType.value = v as WeatherType; });
watch(() => mapStore.currentStage?.weatherIntensity, (v) => { if (v !== undefined) localIntensity.value = v; });
watch(() => mapStore.currentStage?.weatherWindAngle, (v) => { localWindAngle.value = v ?? null; });
watch(() => mapStore.currentStage?.cloudDensity, (v) => { localCloudDensity.value = v ?? 0; });
watch(() => mapStore.currentStage?.cloudSpeed, (v) => { localCloudSpeed.value = v ?? 0.5; });

const currentOption = computed(
  () => OPTIONS.value.find((o) => o.value === localType.value) ?? OPTIONS.value[0]!,
);

let debounce: ReturnType<typeof setTimeout> | null = null;

function pushToServer() {
  const stage = mapStore.currentStage;
  if (!stage) return;
  mapStore.patchStageWeather(stage.id, localType.value, localIntensity.value, localWindAngle.value,
    { density: localCloudDensity.value, speed: localCloudSpeed.value });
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
      cloudDensity: localCloudDensity.value,
      cloudSpeed: localCloudSpeed.value,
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

function setCloudDensity(v: number | null) {
  if (v === null) return;
  localCloudDensity.value = v;
  pushToServer();
}

function setCloudSpeed(v: number | null) {
  if (v === null) return;
  localCloudSpeed.value = v;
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
/* Inside the "time and weather" pop-over of the bar (.sg-pop gives the tokens). */
.weather-panel { display: flex; flex-direction: column; gap: 8px; width: 260px; padding-top: 12px; border-top: 1px solid var(--line-soft); }
.panel-header { display: flex; align-items: center; gap: 8px; }
.weather-icon { color: var(--gold); }
.weather-label { font-family: var(--font-display); font-size: 1.1rem; color: var(--ink); }
.sync-badge { color: var(--gold); display: inline-flex; margin-left: auto; }
.weather-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.weather-btn, .compass-btn {
  height: 36px; display: grid; place-items: center;
  border: 1px solid var(--line-soft); border-radius: 4px; background: var(--night-0); color: var(--ink-muted); cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
  &:hover { border-color: rgba(253, 200, 0, 0.45); color: var(--ink); }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
.weather-btn--active, .compass-btn--active, .compass-btn--reset { background: var(--gold); border-color: var(--gold); color: #111827; }
.weather-btn--active:hover, .compass-btn--active:hover, .compass-btn--reset:hover { color: #111827; }
.intensity-row { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
.intensity-label, .direction-label { font-size: 0.6875rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-muted); }
.intensity-val { font-size: 0.75rem; color: var(--ink); font-variant-numeric: tabular-nums; }
.intensity-slider { padding: 0 4px; }
.clouds { display: flex; flex-direction: column; gap: 4px; padding-top: 8px; border-top: 1px solid var(--line-soft); }
.clouds-head { display: flex; align-items: center; gap: 6px; }
.clouds-title { font-size: 0.8125rem; color: var(--ink); }
.clouds-info { color: var(--ink-muted); margin-left: auto; cursor: help; }
.compass-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; width: 132px; }
</style>
