<template>
  <div class="amb-picker">
    <!-- Large animated preview of the chosen ambiance -->
    <div class="amb-preview">
      <AmbianceScene :ambiance="model" />
      <div class="amb-preview-shade" />
      <div class="amb-preview-text">
        <div class="amb-preview-name">{{ t(`ambiances.${model}.name`) }}</div>
        <div class="amb-preview-tagline">{{ t(`ambiances.${model}.tagline`) }}</div>
      </div>
      <span v-if="preselected && model === preselected" class="amb-badge">{{ t('ambiances.picker.preselected') }}</span>
      <q-btn
        no-caps unelevated
        class="amb-listen"
        :icon="listening ? 'mdi-stop' : 'mdi-play'"
        :label="listening ? t('ambiances.picker.stop') : t('ambiances.picker.listen')"
        :aria-pressed="listening"
        @click="toggleListen"
      />
    </div>

    <!-- The catalogue: still thumbnails, a radio group (arrows move the choice) -->
    <div class="amb-grid" role="radiogroup" :aria-label="t('ambiances.picker.label')">
      <button
        v-for="(key, i) in AMBIANCE_KEYS"
        :key="key"
        ref="thumbEls"
        type="button"
        role="radio"
        class="amb-thumb"
        :class="{ 'amb-thumb--on': key === model }"
        :aria-checked="key === model"
        :tabindex="key === model ? 0 : -1"
        @click="select(key)"
        @keydown="onKey($event, i)"
      >
        <span class="amb-thumb-art"><AmbianceScene :ambiance="key" mini /></span>
        <span class="amb-thumb-name">{{ t(`ambiances.${key}.name`) }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AmbianceScene from './AmbianceScene.vue';
import { AMBIANCE_KEYS, type AmbianceKey } from 'src/ambiances/catalog';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';

const model = defineModel<AmbianceKey>({ required: true });
defineProps<{
  /** Ambiance advised by the campaign's game system (badge). */
  preselected?: AmbianceKey | null;
}>();

const { t } = useI18n();
const { preview, previewing } = useAmbianceSound();
const thumbEls = ref<HTMLButtonElement[]>([]);

const listening = computed(() => previewing.value !== null);

function select(key: AmbianceKey) {
  model.value = key;
  if (listening.value) preview(key);
}

function toggleListen() {
  preview(listening.value ? null : model.value);
}

/** Radio group keys: arrows move the choice and the focus. */
function onKey(e: KeyboardEvent, i: number) {
  const n = AMBIANCE_KEYS.length;
  const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!delta) return;
  e.preventDefault();
  const next = (i + delta + n) % n;
  select(AMBIANCE_KEYS[next]!);
  thumbEls.value[next]?.focus();
}

onBeforeUnmount(() => {
  if (listening.value) preview(null);
});
</script>

<style scoped>
/* Own tokens: the picker also opens in the game, outside body.seuil. */
.amb-picker {
  --gold: #FDC800;
  --gold-line: #B38D00;
  --night-1: #0A1630;
  --ink: #F3F5FA;
  --ink-muted: #AEB9D3;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.amb-preview {
  position: relative;
  aspect-ratio: 16 / 7;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(253, 200, 0, 0.25);
}
.amb-preview-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(4, 8, 15, 0.9) 0%, rgba(4, 8, 15, 0.2) 55%, rgba(4, 8, 15, 0) 100%);
}
.amb-preview-text {
  position: absolute;
  left: 16px;
  bottom: 12px;
  right: 150px;
}
.amb-preview-name {
  font-family: 'New Rocker', Georgia, serif;
  font-size: 1.6rem;
  line-height: 1.1;
  color: var(--ink);
}
.amb-preview-tagline {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.75rem;
  color: #DCE3F2;
}
.amb-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.7rem;
  font-weight: 600;
}
.amb-listen {
  position: absolute;
  right: 12px;
  bottom: 12px;
  background: rgba(4, 8, 15, 0.75) !important;
  color: var(--ink) !important;
  border: 1px solid rgba(255, 255, 255, 0.35);
  font-family: 'New Rocker', Georgia, serif;
}
.amb-listen[aria-pressed='true'] { border-color: var(--gold); color: var(--gold) !important; }

.amb-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.amb-thumb {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
  text-align: left;
  color: var(--ink-muted);
}
.amb-thumb-art {
  position: relative;
  display: block;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.12);
  transition: border-color 0.15s, transform 0.15s;
}
.amb-thumb:hover .amb-thumb-art { border-color: rgba(255, 255, 255, 0.4); transform: translateY(-2px); }
.amb-thumb--on .amb-thumb-art { border-color: var(--gold); box-shadow: 0 0 14px rgba(253, 200, 0, 0.4); }
.amb-thumb--on { color: var(--gold); }
.amb-thumb-name {
  font-family: 'New Rocker', Georgia, serif;
  font-size: 0.9rem;
  line-height: 1.2;
}
.amb-thumb:focus-visible { outline: none; }
.amb-thumb:focus-visible .amb-thumb-art { box-shadow: 0 0 0 3px #04080F, 0 0 0 5px var(--gold); }
</style>
