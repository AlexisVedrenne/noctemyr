<template>
  <transition name="conn-banner">
    <div v-if="visible" class="conn-banner" role="status" aria-live="polite">
      <q-spinner-dots v-if="status === 'reconnecting'" size="18px" class="conn-banner__icon" />
      <q-icon v-else name="mdi-wifi-off" size="18px" class="conn-banner__icon" />
      <span>{{ status === 'reconnecting' ? $t('game.connection.reconnecting') : $t('game.connection.lost') }}</span>
      <q-btn
        v-if="status === 'disconnected'"
        flat dense no-caps
        class="conn-banner__retry"
        :label="$t('game.connection.retry')"
        @click="realtime.retryNow()"
      />
    </div>
  </transition>
</template>

<script setup lang="ts">
// Says when the realtime connection is down: the map no longer shows what the others do.
import { computed } from 'vue';
import { realtime } from 'src/boot/realtime';

const status = realtime.status;
const visible = computed(() => status.value === 'reconnecting' || status.value === 'disconnected');
</script>

<style scoped lang="scss">
.conn-banner {
  position: absolute;
  top: var(--sg-banner-top, 12px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 1400;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100% - 32px);
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.5);
  background: var(--sg-surface);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);

  &__icon {
    flex-shrink: 0;
    color: var(--warn);
  }

  &__retry {
    color: var(--gold) !important;
    font-family: var(--font-display);
  }
}

.conn-banner-enter-active,
.conn-banner-leave-active {
  transition: opacity 200ms, transform 200ms;
}

.conn-banner-enter-from,
.conn-banner-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}
</style>
