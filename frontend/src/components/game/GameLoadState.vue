<template>
  <div class="load-state" :class="{ 'load-state--soft': state === 'noMap' }" role="status">
    <q-icon :name="icon" size="56px" class="load-state__icon" />
    <div class="load-state__title">{{ title }}</div>
    <div class="load-state__text">{{ text }}</div>
    <div class="load-state__actions">
      <q-btn
        v-if="state === 'error'"
        unelevated no-caps color="primary"
        icon="mdi-refresh"
        :label="$t('game.loadState.retry')"
        :loading="retrying"
        @click="emit('retry')"
      />
      <q-btn
        v-if="state === 'noMap' && isMJ"
        unelevated no-caps color="primary"
        icon="mdi-layers-outline"
        :label="$t('game.loadState.openScenes')"
        @click="emit('openScenes')"
      />
      <q-btn
        v-if="state !== 'noMap'"
        flat no-caps text-color="grey-4"
        icon="mdi-arrow-left"
        :label="$t('game.loadState.back')"
        @click="emit('back')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
// Full-canvas screens when there is nothing to play on: the game could not be loaded
// (server error, refused / unknown campaign) or the campaign has no map yet.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  state: 'error' | 'forbidden' | 'noMap';
  isMJ: boolean;
  /** Server / network message for the 'error' state. */
  message: string;
  retrying: boolean;
}>();

const emit = defineEmits<{
  retry: [];
  back: [];
  openScenes: [];
}>();

const { t } = useI18n();

const icon = computed(() => {
  switch (props.state) {
    case 'error': return 'mdi-cloud-alert-outline';
    case 'forbidden': return 'mdi-lock-outline';
    default: return 'mdi-map-outline';
  }
});

const title = computed(() => {
  switch (props.state) {
    case 'error': return t('game.loadState.errorTitle');
    case 'forbidden': return t('game.loadState.forbiddenTitle');
    default: return props.isMJ ? t('game.loadState.noMapTitleGm') : t('game.loadState.noMapTitlePlayer');
  }
});

const text = computed(() => {
  switch (props.state) {
    case 'error': return t('game.loadState.errorText', { message: props.message });
    case 'forbidden': return t('game.loadState.forbiddenText');
    default: return props.isMJ ? t('game.loadState.noMapTextGm') : t('game.loadState.noMapTextPlayer');
  }
});
</script>

<style scoped lang="scss">
.load-state {
  position: absolute;
  inset: 0;
  z-index: 1500;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
  background: var(--night-0);

  // No map yet: under the campaign status screens (preparation, pause, end), which say more.
  &--soft {
    z-index: 90;
    background: transparent;
  }

  &__icon {
    color: var(--gold);
  }

  &__title {
    font-family: var(--font-display);
    font-size: 1.8rem;
    font-weight: 400;
    color: var(--ink);
  }

  &__text {
    max-width: 460px;
    font-size: 0.95rem;
    line-height: 1.5;
    font-family: var(--font-mono);
    color: var(--ink-muted);
  }

  &__actions {
    display: flex;
    gap: 12px;
    margin-top: 8px;
  }
}
</style>
