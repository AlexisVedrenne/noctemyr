<template>
  <div class="meter">
    <p class="meter-text">
      <strong>{{ humanSize(usedBytes) }}</strong>
      <span>{{ limitBytes === null ? t('storage.noLimit') : t('storage.outOf', { limit: humanSize(limitBytes) }) }}</span>
    </p>
    <q-linear-progress
      v-if="limitBytes !== null"
      :value="ratio"
      size="8px"
      rounded
      dark
      :color="ratio >= 0.9 ? 'negative' : 'primary'"
      :aria-label="t('storage.meterLabel')"
      :aria-valuetext="`${humanSize(usedBytes)} ${t('storage.outOf', { limit: humanSize(limitBytes) })}`"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { humanSize } from 'src/utils/mediaFile';

/** Space used, with a bar when there is a limit (null = none). */
const props = defineProps<{ usedBytes: number; limitBytes: number | null }>();
const { t } = useI18n();
const ratio = computed(() => (props.limitBytes ? Math.min(1, props.usedBytes / props.limitBytes) : 0));
</script>

<style scoped>
.meter { display: flex; flex-direction: column; gap: 8px; }
.meter-text { margin: 0; display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 8px; font-size: 0.875rem; color: var(--sd-ink-muted, var(--ink-muted)); }
.meter-text strong { font-family: var(--sd-display, var(--font-display)); font-size: 1.5rem; font-weight: 400; line-height: 1.2; color: var(--sd-ink, var(--ink)); }
</style>
