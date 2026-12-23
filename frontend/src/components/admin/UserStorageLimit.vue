<template>
  <section class="limit" :aria-labelledby="titleId">
    <h3 :id="titleId" class="limit-label">{{ t('admin.storage.title') }}</h3>
    <p v-if="unlimited" class="limit-hint">{{ t('admin.storage.superAdmin', { used: humanSize(usedBytes) }) }}</p>
    <template v-else>
      <StorageMeter :used-bytes="usedBytes" :limit-bytes="limitBytes" />
      <div class="limit-row">
        <q-select
          v-model="choice"
          :options="options"
          emit-value map-options
          outlined dense dark
          :label="t('admin.storage.userLimit')"
        />
        <StorageLimitInput v-if="choice === 'own'" v-model="own" :label="t('admin.storage.userOwn')" />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { humanSize } from 'src/utils/mediaFile';
import StorageMeter from 'src/components/storage/StorageMeter.vue';
import StorageLimitInput from './StorageLimitInput.vue';

/**
 * Space limit of one account (admin's edit window). Model: MB, 0 = none, null = the instance's limit;
 * undefined while the number typed is not valid (nothing to save yet).
 */
const model = defineModel<number | null | undefined>({ required: true });
const props = defineProps<{
  usedBytes: number;
  /** Limit of the instance in MB, 0 = none. */
  instanceLimitMb: number;
  /** A super-admin is never limited. */
  unlimited: boolean;
}>();
const { t } = useI18n();
const titleId = `limit-${Math.random().toString(36).slice(2, 8)}`;

type Choice = 'instance' | 'none' | 'own';
const choice = ref<Choice>(model.value === null || model.value === undefined ? 'instance' : model.value === 0 ? 'none' : 'own');
const own = ref<number | null>(model.value || props.instanceLimitMb || 250);

const instanceText = computed(() => (props.instanceLimitMb
  ? t('admin.storage.asInstance', { limit: `${props.instanceLimitMb} ${t('storage.mb')}` })
  : t('admin.storage.asInstanceNone')));
const options = computed<{ value: Choice; label: string }[]>(() => [
  { value: 'instance', label: instanceText.value },
  { value: 'own', label: t('admin.storage.own') },
  { value: 'none', label: t('admin.storage.none') },
]);

watch([choice, own], () => {
  if (choice.value === 'instance') model.value = null;
  else if (choice.value === 'none') model.value = 0;
  else model.value = own.value ?? undefined;
});

const limitBytes = computed(() => {
  const mb = model.value ?? props.instanceLimitMb;
  return mb ? mb * 1024 * 1024 : null;
});
</script>

<style scoped>
.limit { display: flex; flex-direction: column; gap: 12px; }
.limit-label { margin: 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.limit-hint { margin: 0; font-size: 0.8125rem; line-height: 1.5; color: var(--sd-ink-muted); }
.limit-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }

@media (max-width: 599px) {
  .limit-row { grid-template-columns: 1fr; }
}
</style>
