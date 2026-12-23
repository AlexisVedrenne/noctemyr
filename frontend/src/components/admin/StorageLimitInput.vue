<template>
  <q-input
    :model-value="model"
    type="number"
    inputmode="numeric"
    min="0"
    :max="MAX_MB"
    step="1"
    outlined dense dark
    :label="label"
    :suffix="t('storage.mb')"
    :hint="t('admin.storage.zeroHint')"
    :rules="[(v: unknown) => valid(v) || t('admin.storage.invalid')]"
    @update:model-value="set"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/** Space limit in MB, 0 = none. Null while what is typed is not a valid limit. */
const model = defineModel<number | null>({ required: true });
defineProps<{ label: string }>();
const { t } = useI18n();

const MAX_MB = 1024 * 1024;

function valid(v: unknown): boolean {
  if (v === null || v === '') return false;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= MAX_MB;
}
function set(v: string | number | null) {
  model.value = valid(v) ? Number(v) : null;
}
</script>
