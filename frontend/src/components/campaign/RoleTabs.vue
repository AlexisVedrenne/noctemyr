<template>
  <q-tabs
    :model-value="modelValue"
    dense
    no-caps
    inline-label
    class="role-tabs"
    active-class="role-tab--active"
    indicator-color="primary"
    :aria-label="t('home.tables.role')"
    @update:model-value="pick"
  >
    <q-tab name="gm" icon="mdi-crown" :label="t('home.tables.gm')" class="role-tab">
      <span class="count">{{ gmCount }}</span>
    </q-tab>
    <q-tab name="player" icon="mdi-sword" :label="t('home.tables.player')" class="role-tab">
      <span class="count">{{ playerCount }}</span>
    </q-tab>
  </q-tabs>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import type { TableRole } from 'src/components/home/homeModel';

/** "I run / I play" with their counts (home page, campaigns page). */
defineProps<{ modelValue: TableRole; gmCount: number; playerCount: number }>();
const emit = defineEmits<{ 'update:modelValue': [role: TableRole] }>();

const { t } = useI18n();
const { play } = useAmbianceSound();

function pick(role: string | number) {
  play('page');
  emit('update:modelValue', role === 'player' ? 'player' : 'gm');
}
</script>

<style scoped>
.role-tabs { background: var(--night-1); border: 1px solid var(--line-soft); border-radius: 8px; padding: 4px; }
.role-tab { min-height: 40px; border-radius: 4px; padding: 0 12px; font-family: var(--font-display); font-size: 1rem; color: var(--ink-muted); }
.role-tab--active { color: var(--gold); background: var(--night-2); }
.role-tab :deep(.q-tab__label) { font-size: 1rem; font-weight: 400; }
.role-tab :deep(.q-tab__icon) { font-size: 16px; }
.role-tab :deep(.q-tab__indicator) { height: 2px; }
.count { margin-left: 8px; font-family: var(--font-mono); font-size: 0.75rem; padding: 0 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.08); color: var(--ink); }
</style>
