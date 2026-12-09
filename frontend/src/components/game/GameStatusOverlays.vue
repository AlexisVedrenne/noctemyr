<template>
  <!-- Spawn overlay -->
  <div v-if="spawning" class="spawn-overlay" @click="emit('spawnClick', $event)">
    <q-icon name="mdi-shield-sword" size="48px" color="accent" class="q-mb-sm" />
    <div class="text-body2 text-cream">{{ $t('game.spawn.overlayText') }}</div>
    <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="emit('cancelSpawn')" />
  </div>

  <!-- Give mode: the map stays visible, clicks go to the receiving token; a banner says what to do -->
  <div v-if="giveItemName !== null" class="give-catcher" @click="emit('giveClick', $event)" />
  <div v-if="giveItemName !== null" class="give-banner" role="status">
    <q-icon name="mdi-account-arrow-right" size="16px" />
    <span>{{ $t('game.giveMode.banner', { item: giveItemName }) }}</span>
    <button type="button" class="give-cancel" @click.stop="emit('cancelGive')">{{ $t('common.cancel') }}</button>
  </div>

  <!-- Preparation overlay (joueurs uniquement) -->
  <div v-if="campaignStatus === 'Preparation' && !isMJ" class="status-overlay">
    <q-icon name="mdi-castle" size="72px" color="grey-5" />
    <div class="text-h5 text-grey-4 q-mt-md">{{ $t('game.overlay.preparationTitle') }}</div>
    <div class="text-body2 text-grey-6 q-mt-sm">{{ $t('game.overlay.preparationSub') }}</div>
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
    <q-icon name="mdi-flag-checkered" size="72px" color="grey-5" />
    <div class="text-h5 text-grey-4 q-mt-md">{{ $t('game.overlay.endedTitle') }}</div>
  </div>
</template>

<script setup lang="ts">
// Full-canvas overlays: interaction modes (encounter spawn, item give) and
// campaign status screens shown to players (preparation / pause / ended).
defineProps<{
  campaignStatus: string;
  isMJ: boolean;
  spawning: boolean;
  /** Item being given ("2 × Corde"), or null when give mode is off. */
  giveItemName: string | null;
}>();

const emit = defineEmits<{
  spawnClick: [e: MouseEvent];
  cancelSpawn: [];
  giveClick: [e: MouseEvent];
  cancelGive: [];
}>();
</script>

<style scoped lang="scss">
.status-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
  pointer-events: all;

  &--pause {
    justify-content: flex-start;
    padding-top: 64px;
    background: transparent;
  }
}

.pause-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 18px;
  border-radius: 12px;
  border: 1px solid rgba(245, 158, 11, 0.6);
  background: rgba(20, 18, 40, 0.94);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);

  &__icon { color: #fbbf24; }
  &__title { font-weight: 600; color: #fde68a; }
  &__sub { font-size: 0.85rem; color: #e5e7eb; }
}

.spawn-overlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  cursor: crosshair;

  .text-cream { color: #f0e4d2; }
}

.give-catcher {
  position: absolute;
  inset: 0;
  z-index: 100;
  cursor: crosshair;
}

.give-banner {
  position: absolute;
  top: 120px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1300;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(165, 180, 252, 0.45);
  background: rgba(12, 11, 22, 0.92);
  color: #C7D2FE;
  font-size: 0.8rem;
  white-space: nowrap;
}

.give-cancel {
  border: 1px solid rgba(165, 180, 252, 0.35);
  border-radius: 999px;
  background: transparent;
  color: #EEF2FF;
  font: inherit;
  padding: 2px 10px;
  cursor: pointer;
  &:hover { background: rgba(99, 102, 241, 0.2); }
  &:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 1px; }
}
</style>
