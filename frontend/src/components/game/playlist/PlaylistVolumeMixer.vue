<template>
  <div class="volume-section">
    <div v-for="ch in channels" :key="ch.key" class="volume-row">
      <q-icon :name="ch.icon" size="14px" :color="`${ch.color}-3`" />
      <span class="volume-label">{{ ch.label }}</span>
      <q-slider
        v-model="ch.model.value"
        :aria-label="ch.label"
        :min="0" :max="1" :step="0.05"
        :color="`${ch.color}-5`" class="volume-slider"
      />
      <span class="volume-val">{{ Math.round(ch.model.value * 100) }}%</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocalAudioMix } from 'src/composables/useLocalAudioMix';

/** Local (per player) volume of each audio layer, saved in localStorage by useLocalAudioMix. */
const { t } = useI18n();
const { musicVolume, ambientVolume, weatherVolume, sfxVolume } = useLocalAudioMix();

const channels = computed(() => [
  { key: 'music', icon: 'mdi-music-note', color: 'purple', label: t('game.playlistPanel.volumeMusic'), model: musicVolume },
  { key: 'ambient', icon: 'mdi-weather-windy', color: 'blue', label: t('game.playlistPanel.volumeAmbient'), model: ambientVolume },
  { key: 'weather', icon: 'mdi-weather-lightning-rainy', color: 'teal', label: t('game.playlistPanel.volumeWeather'), model: weatherVolume },
  { key: 'sfx', icon: 'mdi-bell-ring-outline', color: 'orange', label: t('game.playlistPanel.volumeSfx'), model: sfxVolume },
]);
</script>

<style scoped lang="scss">
/* ── Volume ───────────────────────────────────────────── */
.volume-section {
  padding: 10px 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}
.volume-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.volume-label {
  font-size: 11px;
  color: rgba(165, 180, 252, 0.55);
  width: 52px;
  flex-shrink: 0;
}
.volume-slider { flex: 1; }
.volume-val {
  width: 34px;
  text-align: right;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.60);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
</style>
