<template>
  <div class="admin-panel">
    <div class="admin-toolbar">
      <p class="admin-intro">{{ t('admin.conditions.subtitle') }}</p>
      <div class="admin-toolbar-end">
        <q-btn
          unelevated no-caps
          color="primary"
          icon="mdi-plus"
          class="seuil-gleam seuil-head-btn"
          :label="t('admin.conditions.dialog.createTitle')"
          @click="openDialog()"
        />
      </div>
    </div>

    <div v-if="state === 'loading' && !conditionStore.loaded" class="admin-wait" role="status">
      <q-spinner-dots color="primary" size="40px" />
    </div>
    <div v-else-if="state === 'error'" class="seuil-list-empty" role="alert">
      <p>{{ t('admin.page.loadError') }}</p>
      <q-btn flat no-caps icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="$emit('reload')" />
    </div>

    <ul v-else-if="conditionStore.definitions.length" class="cond-grid">
      <li
        v-for="cond in conditionStore.definitions"
        :key="cond.id"
        class="cond-tile"
        @mouseenter="live = cond.id"
        @mouseleave="live = null"
        @focusin="live = cond.id"
        @focusout="live = null"
      >
        <div class="cond-top">
          <ConditionBadge
            :icon="cond.iconMdi"
            :color="cond.color"
            :animation-type="cond.animationType"
            :animation-speed="cond.animationSpeed"
            :show-aura="cond.showAura"
            :aura-size="cond.auraSize"
            :live="live === cond.id"
            :size="44"
          />
          <div class="cond-info">
            <h3 class="cond-label">{{ conditionLabel(cond) }}</h3>
            <div class="cond-key" :title="t('admin.conditions.dialog.key')">{{ cond.key }}</div>
          </div>
        </div>
        <div class="cond-facts">
          <span>{{ conditionEffectsText(t, cond) }}</span>
          <span :class="{ 'cond-used': cond.usageCount }">
            {{ cond.usageCount ? t('admin.conditions.usage', cond.usageCount) : t('admin.conditions.unused') }}
          </span>
        </div>
        <div class="cond-actions">
          <q-btn
            flat no-caps
            icon="mdi-pencil-outline"
            :label="t('common.tooltipEdit')"
            :aria-label="t('admin.conditions.editAria', { name: conditionLabel(cond) })"
            @click="openDialog(cond)"
          />
          <q-btn
            flat no-caps
            icon="mdi-delete-outline"
            class="cond-delete"
            :label="t('common.tooltipDelete')"
            :aria-label="t('admin.conditions.deleteAria', { name: conditionLabel(cond) })"
            @click="confirmDelete(cond)"
          />
        </div>
      </li>
    </ul>

    <div v-else class="seuil-list-empty">
      <p>{{ t('admin.conditions.empty') }}</p>
      <q-btn unelevated no-caps color="primary" :label="t('admin.conditions.createFirst')" @click="openDialog()" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { ConditionStore } from 'src/stores/condition';
import { conditionEffectsText, conditionLabel } from 'src/utils/conditionDisplay';
import ConditionDialog from 'src/components/admin/ConditionDialog.vue';
import ConditionBadge from 'src/components/admin/ConditionBadge.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

/** Token conditions of the instance (admin page, "Conditions" tab). */
defineProps<{ state: 'loading' | 'ok' | 'error' }>();
defineEmits<{ reload: [] }>();

const $q = useQuasar();
const { t } = useI18n();
const conditionStore = ConditionStore();
// The tile under the pointer or the focus plays its effect; the others stay still.
const live = ref<string | null>(null);

function openDialog(condition?: ConditionDefinitionDto) {
  $q.dialog({ component: ConditionDialog, componentProps: { condition } });
}

function confirmDelete(cond: ConditionDefinitionDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('admin.conditions.deleteTitle'),
      message: t('admin.conditions.deleteMsg', { name: conditionLabel(cond) }),
      confirmLabel: t('admin.conditions.deleteBtn'),
      consequences: cond.usageCount ? [t('admin.conditions.deleteFromTokens', cond.usageCount)] : [],
    },
  }).onOk(() => { void conditionStore.deleteDefinition(cond.id); });
}
</script>

<style scoped lang="scss">
@use './admin-panel';

.cond-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 16px;
}
.cond-tile {
  display: flex; flex-direction: column; gap: 12px;
  padding: 16px; border-radius: 6px;
  background: rgba(10, 22, 48, 0.6); border: 1px solid var(--line-soft);
  transition: border-color 0.15s;
  &:hover, &:focus-within { border-color: rgba(253, 200, 0, 0.3); }
}
.cond-top { display: flex; align-items: center; gap: 12px; }
.cond-info { min-width: 0; }
.cond-label { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 1.3rem; line-height: 1.15; color: var(--ink); overflow-wrap: anywhere; }
.cond-key { margin-top: 2px; font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
.cond-facts { display: flex; flex-direction: column; gap: 4px; font-size: 0.75rem; color: var(--ink-muted); }
.cond-used { color: var(--gold); }
.cond-actions { display: flex; gap: 4px; margin-top: auto; margin-left: -8px; }
.cond-actions .cond-delete { color: #FCA5A5 !important; }
</style>
