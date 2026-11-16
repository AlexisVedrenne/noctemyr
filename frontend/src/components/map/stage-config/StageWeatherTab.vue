<template>
  <div class="panel-content">

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.weatherTypeLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.weatherTypeHint') }}</div>
      <q-select
        v-model="form.weatherType"
        :options="weatherTypeOptions"
        emit-value map-options outlined dense dark color="primary"
        class="dialog-input q-mt-xs"
      >
        <template #prepend><q-icon name="mdi-weather-partly-cloudy" color="primary" size="18px" /></template>
      </q-select>
    </div>

    <template v-if="form.weatherType !== 'none'">
      <div class="form-section">
        <div class="field-label">{{ $t('map.stageConfig.intensityLabel') }}</div>
        <div class="field-hint">{{ $t('map.stageConfig.weatherIntensityHint') }}</div>
        <div class="slider-row q-mt-xs">
          <q-slider v-model.number="form.weatherIntensity" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
          <span class="slider-val">{{ Math.round(form.weatherIntensity * 100) }}%</span>
        </div>
      </div>

      <div class="form-section">
        <div class="toggle-row">
          <div>
            <div class="field-label">{{ $t('map.stageConfig.weatherSoundLabel') }}</div>
            <div class="field-hint">{{ $t('map.stageConfig.weatherSoundHint') }}</div>
          </div>
          <q-toggle v-model="form.weatherSoundEnabled" color="primary" />
        </div>
      </div>

      <div v-if="form.weatherSoundEnabled" class="form-section">
        <div class="field-label">{{ $t('map.stageConfig.weatherVolumeLabel') }}</div>
        <div class="field-hint">{{ $t('map.stageConfig.weatherVolumeHint') }}</div>
        <div class="slider-row q-mt-xs">
          <q-slider v-model.number="form.weatherSoundVolume" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
          <span class="slider-val">{{ Math.round(form.weatherSoundVolume * 100) }}%</span>
        </div>
      </div>
    </template>

    <div v-if="form.weatherType === 'none'" class="weather-empty-state">
      <q-icon name="mdi-weather-sunny" size="36px" class="q-mb-sm" />
      <div>{{ $t('map.stageConfig.weatherEmptyTitle') }}</div>
      <div class="field-hint q-mt-xs">{{ $t('map.stageConfig.weatherEmptyHint') }}</div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StageConfigForm } from './stageConfigForm';

const form = defineModel<StageConfigForm>('form', { required: true });
const { t } = useI18n();
const $t = t;

const weatherTypeOptions = computed(() => [
  { label: t('game.weather.none'),       value: 'none',       icon: 'mdi-weather-sunny' },
  { label: t('game.weather.rainLight'),  value: 'rain_light', icon: 'mdi-weather-rainy' },
  { label: t('game.weather.rainHeavy'),  value: 'rain_heavy', icon: 'mdi-weather-pouring' },
  { label: t('game.weather.storm'),      value: 'storm',      icon: 'mdi-weather-lightning-rainy' },
  { label: t('game.weather.fog'),        value: 'fog',        icon: 'mdi-weather-fog' },
  { label: t('game.weather.wind'),       value: 'wind',       icon: 'mdi-weather-windy' },
  { label: t('game.weather.snow'),       value: 'snow',       icon: 'mdi-weather-snowy' },
  { label: t('game.weather.blizzard'),   value: 'blizzard',   icon: 'mdi-weather-snowy-heavy' },
  { label: t('game.weather.sandstorm'),  value: 'sandstorm',  icon: 'mdi-weather-dust' },
  { label: t('game.weather.ash'),        value: 'ash',        icon: 'mdi-fire' },
]);
</script>

<style scoped lang="scss">
@use './stage-form';

/* Weather empty state */
.weather-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  color: rgba(165, 180, 252, 0.30);
  font-size: 14px;
  font-family: 'Inter', sans-serif;
  text-align: center;
}
</style>
