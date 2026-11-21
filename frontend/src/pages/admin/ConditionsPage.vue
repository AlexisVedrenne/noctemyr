<template>
  <q-page class="conditions-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header -->
    <div class="page-header">
      <q-btn
        v-if="isSuperAdmin"
        flat dense round
        icon="mdi-arrow-left"
        color="primary"
        :to="{ name: 'admin' }"
        :aria-label="t('admin.backToAdmin')"
        class="q-mr-sm"
      >
        <q-tooltip>{{ t('admin.backToAdmin') }}</q-tooltip>
      </q-btn>
      <div class="page-heading">
        <div class="page-eyebrow">{{ t('admin.home.title') }}</div>
        <h1 class="page-title">{{ t('admin.conditions.title') }}</h1>
        <p class="page-subtitle">{{ t('admin.conditions.subtitle') }}</p>
      </div>
      <q-btn
        unelevated no-caps
        icon="mdi-plus"
        :label="t('admin.conditions.dialog.createTitle')"
        class="btn-create"
        @click="openDialog()"
      />
    </div>

    <q-inner-loading :showing="!conditionStore.loaded">
      <q-spinner-dots size="40px" color="primary" />
    </q-inner-loading>

    <div class="conditions-grid">
      <div v-for="cond in conditionStore.definitions" :key="cond.id" class="cond-card">
        <div class="cond-top">
          <div class="cond-icon-wrap" :style="`background: ${cond.color}1a; border-color: ${cond.color}40`" aria-hidden="true">
            <q-icon :name="cond.iconMdi" size="28px" :style="`color: ${cond.color}`" />
          </div>
          <div class="cond-info">
            <h2 class="cond-label">{{ cond.label }}</h2>
            <div class="cond-key" :title="t('admin.conditions.dialog.key')">{{ cond.key }}</div>
          </div>
        </div>

        <div class="cond-effects">
          <q-icon :name="cond.animationType === 'none' && !cond.showAura ? 'mdi-circle-off-outline' : 'mdi-creation-outline'" size="15px" />
          {{ conditionEffectsText(t, cond) }}
        </div>
        <div class="cond-usage">
          {{ cond.usageCount ? t('admin.conditions.usage', cond.usageCount) : t('admin.conditions.unused') }}
        </div>

        <div class="cond-actions">
          <q-btn
            flat dense no-caps
            color="primary"
            icon="mdi-pencil-outline"
            :label="t('common.tooltipEdit')"
            :aria-label="t('admin.conditions.editAria', { name: cond.label })"
            @click="openDialog(cond)"
          />
          <q-btn
            flat dense no-caps
            color="negative"
            icon="mdi-delete-outline"
            :label="t('common.tooltipDelete')"
            :aria-label="t('admin.conditions.deleteAria', { name: cond.label })"
            @click="confirmDelete(cond)"
          />
        </div>
      </div>

      <div v-if="conditionStore.loaded && conditionStore.definitions.length === 0" class="empty-state">
        <q-icon name="mdi-shield-off-outline" size="48px" color="grey-6" />
        <p>{{ t('admin.conditions.empty') }}</p>
        <q-btn unelevated no-caps :label="t('admin.conditions.createFirst')" class="btn-create" @click="openDialog()" />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { ConditionStore } from 'src/stores/condition';
import session from 'src/plugin/localStorage';
import { conditionEffectsText } from 'src/utils/conditionDisplay';
import ConditionDialog from 'src/components/admin/ConditionDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const $q = useQuasar();
const { t } = useI18n();
const conditionStore = ConditionStore();
// The admin home is SuperAdmin only (an Admin manages the conditions alone).
const isSuperAdmin = session.getUser()?.roles?.some((r) => r.name === 'SuperAdmin') ?? false;

function openDialog(condition?: ConditionDefinitionDto) {
  $q.dialog({ component: ConditionDialog, componentProps: { condition } });
}

function confirmDelete(cond: ConditionDefinitionDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('admin.conditions.deleteTitle'),
      message: t('admin.conditions.deleteMsg', { name: cond.label }),
      confirmLabel: t('admin.conditions.deleteBtn'),
      consequences: cond.usageCount ? [t('admin.conditions.deleteFromTokens', cond.usageCount)] : [],
    },
  }).onOk(() => { void conditionStore.deleteDefinition(cond.id); });
}

// Always reload: the usage counts change as games go on.
onMounted(async () => { await conditionStore.fetchDefinitions(); });
</script>

<style scoped>
.conditions-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.page-orb {
  position: fixed; border-radius: 50%; pointer-events: none; z-index: 0;
}
.page-orb--a {
  top: 20%; right: -100px; width: 400px; height: 320px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.06) 0%, transparent 70%);
}

.page-header {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 4px; flex-wrap: wrap;
}
.page-heading { flex: 1; min-width: 0; }
.page-eyebrow {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em; color: #6B7280; line-height: 1;
}
.page-title {
  font-family: 'Gloock', serif; font-size: 1.8rem; font-weight: 400;
  color: #1E1B4B; margin: 2px 0 0; line-height: 1.2;
}
.page-subtitle { margin: 4px 0 0; font-family: 'Inter', sans-serif; font-size: 13px; color: #4B5563; }
.btn-create {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-weight: 500 !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.30) !important;
  border-radius: 8px !important;
}

.conditions-grid {
  position: relative; z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: 12px;
}

.cond-card {
  padding: 16px; border-radius: 12px;
  background: rgba(255,255,255,0.82);
  border: 1px solid rgba(255,255,255,0.60);
  box-shadow: 0 2px 8px rgba(99,102,241,0.05), inset 0 1px 0 rgba(255,255,255,0.80);
  display: flex; flex-direction: column; gap: 8px;
  transition: all 150ms;
}
.cond-card:hover {
  border-color: rgba(99,102,241,0.20);
  box-shadow: 0 6px 18px rgba(99,102,241,0.09), inset 0 1px 0 rgba(255,255,255,0.90);
}

.cond-top { display: flex; align-items: center; gap: 12px; }
.cond-icon-wrap {
  width: 52px; height: 52px; border-radius: 14px; border: 1px solid; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.cond-info { min-width: 0; }
.cond-label {
  margin: 0; font-family: 'Gloock', serif; font-size: 16px; font-weight: 400; color: #1E1B4B; line-height: 1.3;
}
.cond-key {
  font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #6B7280; margin-top: 2px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.cond-effects {
  display: flex; align-items: center; gap: 6px;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #4338CA;
}
.cond-usage { font-family: 'Inter', sans-serif; font-size: 12px; color: #4B5563; }

.cond-actions { display: flex; gap: 8px; margin-top: auto; margin-left: -6px; padding-top: 4px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  padding: 48px 16px; color: #4B5563; font-family: 'Inter', sans-serif; font-size: 14px;
  grid-column: 1 / -1; text-align: center;
}

@media (max-width: 599px) {
  .conditions-page { padding: 12px; gap: 14px; }
  .page-header > .btn-create { width: 100%; margin-top: 8px; }
}
</style>
