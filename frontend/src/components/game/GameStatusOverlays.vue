<template>
  <!-- Spawn overlay -->
  <div v-if="spawning" class="spawn-overlay" @click="emit('spawnClick', $event)">
    <q-icon name="mdi-shield-sword" size="48px" color="accent" class="q-mb-sm" />
    <div class="text-body2 text-cream">{{ $t('game.spawn.overlayText') }}</div>
    <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="emit('cancelSpawn')" />
  </div>

  <!-- Give mode overlay -->
  <div v-if="giveItemName !== null" class="spawn-overlay" @click="emit('giveClick', $event)">
    <q-icon name="mdi-account-arrow-right" size="48px" color="accent" class="q-mb-sm" />
    <div class="text-body2 text-cream">{{ $t('game.giveMode.prefix') }}<strong>« {{ giveItemName }} »</strong></div>
    <q-btn flat dense :label="$t('common.cancel')" color="grey-5" class="q-mt-sm" @click.stop="emit('cancelGive')" />
  </div>

  <!-- Preparation overlay (joueurs uniquement) -->
  <div v-if="campaignStatus === 'Preparation' && !isMJ" class="status-overlay">
    <q-icon name="mdi-castle" size="72px" color="grey-5" />
    <div class="text-h5 text-grey-4 q-mt-md">{{ $t('game.overlay.preparationTitle') }}</div>
    <div class="text-body2 text-grey-6 q-mt-sm">{{ $t('game.overlay.preparationSub') }}</div>
  </div>

  <!-- Pause overlay (joueurs uniquement) — bloque les interactions sans fond noir -->
  <div v-if="campaignStatus === 'Paused' && !isMJ" class="status-overlay status-overlay--pause" />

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
  /** Name of the item being given, or null when give mode is off. */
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
    background: transparent;
  }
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
</style>
