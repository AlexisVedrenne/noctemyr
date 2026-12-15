<template>
  <!-- Spawn mode: the map stays visible, the click places the encounter; a banner says what to do -->
  <div v-if="spawnTemplateName !== null" class="give-catcher" @click="emit('spawnClick', $event)" />
  <div v-if="spawnTemplateName !== null" class="give-banner" role="status">
    <q-icon name="mdi-shield-sword" size="16px" />
    <span>{{ $t('game.spawn.banner', { name: spawnTemplateName }) }}</span>
    <button type="button" class="give-cancel" @click.stop="emit('cancelSpawn')">{{ $t('common.cancel') }}</button>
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
// Full-canvas overlays: interaction modes (encounter spawn, item give) and
// campaign status screens shown to players (preparation / pause / ended).
defineProps<{
  campaignStatus: string;
  isMJ: boolean;
  /** Encounter waiting for its click on the map, or null when spawn mode is off. */
  spawnTemplateName: string | null;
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

.give-catcher {
  position: absolute;
  inset: 0;
  z-index: 100;
  cursor: crosshair;
}

/* Mode banner (encounter, give): same look as the other HUD banners. */
.give-banner {
  position: absolute;
  top: var(--sg-banner-top, 12px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 1300;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 6px 6px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  white-space: nowrap;
  .q-icon { color: var(--gold); }
}

.give-cancel {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  &:hover { border-color: var(--gold); }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
</style>
