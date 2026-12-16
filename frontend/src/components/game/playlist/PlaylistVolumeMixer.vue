<template>
  <section class="vm">
    <button type="button" class="vm-head" :aria-expanded="isOpen" :aria-controls="bodyId" @click="toggle">
      <q-icon name="mdi-tune-vertical-variant" size="16px" class="vm-head-icon" />
      <span class="vm-head-title">{{ t('game.playlistPanel.volumesTitle') }}</span>
      <span v-if="!isOpen" class="vm-head-sum">{{ summary }}</span>
      <q-icon name="mdi-chevron-down" size="18px" class="vm-chevron" :class="{ 'vm-chevron--open': isOpen }" />
    </button>
    <div v-if="isOpen" :id="bodyId" class="vm-body">
      <div v-for="ch in channels" :key="ch.key" class="vm-row">
        <q-icon :name="ch.icon" size="16px" class="vm-icon" />
        <span class="vm-label">{{ ch.label }}</span>
        <q-slider
          :model-value="ch.model.value"
          :aria-label="ch.label"
          :min="0" :max="1" :step="0.05"
          color="primary"
          class="vm-slider"
          @update:model-value="(v) => { if (v !== null) ch.model.value = v; }"
        />
        <span class="vm-val">{{ Math.round(ch.model.value * 100) }} %</span>
      </div>
      <p class="vm-hint">{{ t('game.playlistPanel.volumesHint') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocalAudioMix } from 'src/composables/useLocalAudioMix';

/**
 * Local (this device) volume of each audio layer, saved by useLocalAudioMix (the same as the
 * sound button outside the game). Open or closed is remembered on the device; first time:
 * open for players, closed for the GM.
 */
const props = defineProps<{ isMJ: boolean }>();
const { t } = useI18n();
const { musicVolume, ambientVolume, weatherVolume, sfxVolume } = useLocalAudioMix();

const OPEN_KEY = 'noctaris_game_volumes_open';
const stored = localStorage.getItem(OPEN_KEY);
const isOpen = ref(stored === null ? !props.isMJ : stored === '1');
function toggle() {
  isOpen.value = !isOpen.value;
  localStorage.setItem(OPEN_KEY, isOpen.value ? '1' : '0');
}
const bodyId = `vm-${Math.random().toString(36).slice(2, 8)}`;

const channels = computed(() => [
  { key: 'music', icon: 'mdi-music-note', label: t('game.playlistPanel.volumeMusic'), model: musicVolume },
  { key: 'ambient', icon: 'mdi-weather-windy', label: t('game.playlistPanel.volumeAmbient'), model: ambientVolume },
  { key: 'weather', icon: 'mdi-weather-lightning-rainy', label: t('game.playlistPanel.volumeWeather'), model: weatherVolume },
  { key: 'sfx', icon: 'mdi-bell-ring-outline', label: t('game.playlistPanel.volumeSfx'), model: sfxVolume },
]);
/** Closed: the music volume, the one changed most. */
const summary = computed(() => `${t('game.playlistPanel.volumeMusic')} ${Math.round(musicVolume.value * 100)} %`);
</script>

<style scoped>
.vm {
  margin: 8px 10px 0;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
  flex-shrink: 0;
  overflow: hidden;
}
.vm-head {
  width: 100%;
  min-height: 38px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px 0 10px;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.vm-head:hover { background: rgba(255, 255, 255, 0.03); }
.vm-head:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
.vm-head-icon { color: var(--gold); }
.vm-head-title { flex: 1; font-family: var(--font-display); font-size: 0.95rem; }
.vm-head-sum { color: var(--ink-muted); font-size: 0.75rem; }
.vm-chevron { color: var(--ink-muted); transform: rotate(-90deg); transition: transform var(--sg-quick) var(--sg-ease); }
.vm-chevron--open { transform: none; }
.vm-body { padding: 4px 12px 10px; border-top: 1px solid var(--line-soft); display: flex; flex-direction: column; gap: 2px; }
.vm-row { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.vm-icon { color: var(--ink-muted); flex-shrink: 0; }
.vm-label { width: 66px; flex-shrink: 0; color: var(--ink-muted); font-size: 0.75rem; }
.vm-slider { flex: 1; }
.vm-val { width: 44px; flex-shrink: 0; text-align: right; color: var(--gold); font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.vm-hint { margin: 4px 0 0; color: var(--ink-muted); font-size: 0.6875rem; }
</style>
