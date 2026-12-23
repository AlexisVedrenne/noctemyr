<template>
  <!-- Spawn mode: the map stays visible, the click places the encounter (banner: GamePage, top centre) -->
  <div
    v-if="spawnTemplateName !== null"
    class="give-catcher"
    @click="emit('spawnClick', $event)"
    @mousemove="onSpawnMove"
    @mouseleave="hoverCell = null"
  />
  <!-- Cell under the pointer: the tokens are laid out around it -->
  <div v-if="spawnTemplateName !== null && cellStyle" class="spawn-cell" :style="cellStyle" aria-hidden="true" />

  <!-- Give mode: the map stays visible, clicks go to the receiving token (banner: GamePage) -->
  <div v-if="giveItemName !== null" class="give-catcher" @click="emit('giveClick', $event)" />

  <!-- Preparation overlay (joueurs uniquement) -->
  <div v-if="campaignStatus === 'Preparation' && !isMJ" class="status-overlay">
    <q-icon name="mdi-hammer-wrench" size="56px" class="status-icon" />
    <div class="status-title">{{ $t('game.overlay.preparationTitle') }}</div>
    <div class="status-sub">{{ $t('game.overlay.preparationSub') }}</div>
  </div>

  <!-- Pause overlay (joueurs uniquement) — bloque les interactions sans fond noir -->
  <div v-if="campaignStatus === 'Paused' && !isMJ" class="status-overlay status-overlay--pause">
    <div class="pause-banner" role="status">
      <q-icon name="mdi-pause-circle-outline" size="24px" class="pause-banner__icon" />
      <div>
        <div class="pause-banner__title">{{ $t('game.overlay.pausedTitle') }}</div>
        <div class="pause-banner__sub">{{ $t('game.overlay.pausedSub') }}</div>
      </div>
    </div>
  </div>

  <!-- Ended overlay (joueurs uniquement) -->
  <div v-if="campaignStatus === 'Ended' && !isMJ" class="status-overlay">
    <q-icon name="mdi-flag-checkered" size="56px" class="status-icon" />
    <div class="status-title">{{ $t('game.overlay.endedTitle') }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

// Full-canvas overlays: interaction modes (encounter spawn, item give) and
// campaign status screens shown to players (preparation / pause / ended).
const props = withDefaults(defineProps<{
  campaignStatus: string;
  isMJ: boolean;
  /** Encounter waiting for its click on the map, or null when spawn mode is off. */
  spawnTemplateName: string | null;
  /** Item being given, or null when give mode is off. */
  giveItemName: string | null;
  /** Map view and level size, to outline the cell under the pointer in spawn mode. */
  pan?: { x: number; y: number };
  scale?: number;
  gridSize?: number;
  stageWidth?: number;
  stageHeight?: number;
}>(), { pan: () => ({ x: 0, y: 0 }), scale: 1, gridSize: 0, stageWidth: 0, stageHeight: 0 });

const emit = defineEmits<{
  spawnClick: [e: MouseEvent];
  giveClick: [e: MouseEvent];
}>();

/** Cell (in grid units) under the pointer while an encounter waits for its click. */
const hoverCell = ref<{ cx: number; cy: number } | null>(null);
watch(() => props.spawnTemplateName, (name) => { if (name === null) hoverCell.value = null; });

function onSpawnMove(e: MouseEvent) {
  const g = props.gridSize;
  if (!g) return;
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = (e.clientX - rect.left - props.pan.x) / props.scale;
  const y = (e.clientY - rect.top - props.pan.y) / props.scale;
  const inside = x >= 0 && y >= 0 && (!props.stageWidth || x < props.stageWidth) && (!props.stageHeight || y < props.stageHeight);
  hoverCell.value = inside ? { cx: Math.floor(x / g), cy: Math.floor(y / g) } : null;
}

const cellStyle = computed(() => {
  const c = hoverCell.value;
  const g = props.gridSize;
  if (!c || !g) return null;
  const size = g * props.scale;
  return {
    transform: `translate(${props.pan.x + c.cx * size}px, ${props.pan.y + c.cy * size}px)`,
    width: `${size}px`,
    height: `${size}px`,
  };
});
</script>

<style scoped lang="scss">
/* Player screens for a campaign in preparation / ended: the night over the map. */
.status-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(4, 8, 15, 0.82);
  pointer-events: all;
  text-align: center;

  &--pause {
    justify-content: flex-start;
    padding-top: var(--sg-banner-top, 12px);
    background: transparent;
  }
}
.status-icon { color: var(--gold); }
.status-title { font-family: var(--font-display); font-size: 2rem; line-height: 1.1; color: var(--ink); }
.status-sub { max-width: 420px; font-family: var(--font-mono); font-size: 0.875rem; color: var(--ink-muted); }

.pause-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 18px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.5);
  background: var(--sg-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);

  &__icon { color: var(--warn); }
  &__title { font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
  &__sub { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
}

.spawn-cell {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 101;
  border: 2px solid var(--gold);
  border-radius: 3px;
  background: rgba(253, 200, 0, 0.12);
  box-shadow: 0 0 0 1px rgba(4, 8, 15, 0.7), 0 0 14px rgba(253, 200, 0, 0.35);
  pointer-events: none;
}

.give-catcher {
  position: absolute;
  inset: 0;
  z-index: 100;
  cursor: crosshair;
}
</style>
