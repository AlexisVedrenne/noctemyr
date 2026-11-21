<template>
  <q-page class="gamesystems-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header (same as the other admin sub-pages) -->
    <div class="page-header">
      <q-btn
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
        <h1 class="page-title">{{ t('admin.gameSystems.title') }}</h1>
        <p class="page-subtitle">{{ t('admin.gameSystems.subtitle') }}</p>
      </div>
    </div>

    <div v-if="loading" class="loading-state">
      <q-spinner-dots size="40px" color="primary" />
    </div>

    <div v-else-if="loadError" class="empty-state" role="alert">
      <q-icon name="mdi-alert-circle-outline" size="40px" color="negative" />
      <p>{{ loadError }}</p>
      <q-btn unelevated no-caps color="primary" icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="load" />
    </div>

    <ol v-else-if="sortedSystems.length > 0" class="systems-list">
      <li
        v-for="(sys, index) in sortedSystems"
        :key="sys.id"
        class="sys-row"
        :class="{ 'sys-row--off': !offered(sys) }"
      >
        <div class="sys-identity">
          <div class="sys-icon-wrap" aria-hidden="true">
            <img v-if="sys.iconUrl" :src="sys.iconUrl" class="sys-icon-img" alt="" />
            <q-icon v-else name="mdi-dice-d20-outline" size="22px" />
          </div>
          <div class="sys-info">
            <h2 class="sys-label">{{ sys.label }}</h2>
            <div class="sys-key">{{ sys.key }}</div>
          </div>
        </div>

        <p class="sys-status" :class="`sys-status--${status(sys)}`">
          <q-icon :name="STATUS_ICON[status(sys)]" size="16px" />
          {{ t(`admin.gameSystems.status.${status(sys)}`) }}
        </p>

        <div class="sys-controls">
          <q-toggle
            :model-value="sys.isVisible"
            :label="t('admin.gameSystems.offered')"
            color="primary"
            :disable="updating === sys.id || (!sys.hasImplementation && !sys.isVisible)"
            @update:model-value="(v: boolean) => patchField(sys, 'isVisible', v)"
          />
          <q-toggle
            :model-value="sys.isDeprecated"
            :label="t('admin.gameSystems.deprecated')"
            color="warning"
            :disable="updating === sys.id"
            @update:model-value="(v: boolean) => patchField(sys, 'isDeprecated', v)"
          />
        </div>

        <div class="sys-actions">
          <q-btn
            flat dense round
            icon="mdi-arrow-up"
            color="primary"
            :disable="index === 0 || reordering"
            :aria-label="t('admin.gameSystems.moveUp', { name: sys.label })"
            @click="move(index, -1)"
          >
            <q-tooltip>{{ t('admin.gameSystems.moveUpShort') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat dense round
            icon="mdi-arrow-down"
            color="primary"
            :disable="index === sortedSystems.length - 1 || reordering"
            :aria-label="t('admin.gameSystems.moveDown', { name: sys.label })"
            @click="move(index, 1)"
          >
            <q-tooltip>{{ t('admin.gameSystems.moveDownShort') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat dense no-caps
            color="primary"
            icon="mdi-pencil-outline"
            :label="t('common.tooltipEdit')"
            :aria-label="t('admin.gameSystems.editAria', { name: sys.label })"
            @click="openEdit(sys)"
          />
        </div>
      </li>
    </ol>

    <div v-else class="empty-state">
      <q-icon name="mdi-dice-d20-outline" size="40px" color="grey-6" />
      <p>{{ t('admin.gameSystems.empty') }}</p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { GameSystemStore } from 'src/stores/gameSystem';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import GameSystemDialog from 'src/components/admin/GameSystemDialog.vue';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';

type Status = 'offered' | 'hidden' | 'deprecated' | 'noCode';
const STATUS_ICON: Record<Status, string> = {
  offered: 'mdi-check-circle-outline',
  hidden: 'mdi-eye-off-outline',
  deprecated: 'mdi-archive-outline',
  noCode: 'mdi-code-tags',
};

const $q = useQuasar();
const { t } = useI18n();
const store = GameSystemStore();
const loading = ref(false);
const loadError = ref('');
const updating = ref<string | null>(null);
const reordering = ref(false);

const sortedSystems = computed(() => [...store.systems].sort((a, b) => a.sortOrder - b.sortOrder));

function offered(sys: GameSystemDto): boolean {
  return sys.isVisible && !sys.isDeprecated && sys.hasImplementation;
}
function status(sys: GameSystemDto): Status {
  if (!sys.hasImplementation) return 'noCode';
  if (sys.isDeprecated) return 'deprecated';
  return sys.isVisible ? 'offered' : 'hidden';
}

async function patchField(sys: GameSystemDto, field: 'isVisible' | 'isDeprecated', value: boolean) {
  updating.value = sys.id;
  try {
    await store.update(sys.id, {
      description: sys.description,
      rulesContent: sys.rulesContent,
      iconUrl: sys.iconUrl,
      configJson: sys.configJson,
      isVisible: field === 'isVisible' ? value : sys.isVisible,
      isDeprecated: field === 'isDeprecated' ? value : sys.isDeprecated,
      sortOrder: sys.sortOrder,
    });
  } catch (error: unknown) {
    // The toggle shows the store value, which did not change: it springs back by itself.
    notify.errorNotify(apiErrorMessage(error));
  } finally {
    updating.value = null;
  }
}

async function move(index: number, delta: -1 | 1) {
  const ids = sortedSystems.value.map((s) => s.id);
  const target = index + delta;
  const moved = ids[index];
  const other = ids[target];
  if (moved === undefined || other === undefined) return;
  ids[index] = other;
  ids[target] = moved;
  reordering.value = true;
  try {
    await store.reorder(ids);
  } catch (error: unknown) {
    notify.errorNotify(apiErrorMessage(error));
  } finally {
    reordering.value = false;
  }
}

function openEdit(sys: GameSystemDto) {
  $q.dialog({ component: GameSystemDialog, componentProps: { system: sys } });
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    await store.fetchAllAdmin();
  } catch (error: unknown) {
    loadError.value = apiErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.gamesystems-page {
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
  background: radial-gradient(ellipse, rgba(20, 184, 166, 0.07) 0%, transparent 70%);
}

.page-header {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 4px;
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

.loading-state { display: flex; justify-content: center; padding: 48px; }

.systems-list {
  position: relative; z-index: 1;
  list-style: none; margin: 0; padding: 0;
  display: flex; flex-direction: column; gap: 10px;
}

.sys-row {
  display: grid;
  grid-template-columns: minmax(180px, 1.2fr) minmax(180px, 1.4fr) auto auto;
  align-items: center;
  gap: 12px 20px;
  padding: 14px 18px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(99, 102, 241, 0.10);
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.05);
  border-radius: 12px;
}
.sys-row--off { background: rgba(243, 244, 246, 0.9); }

.sys-identity { display: flex; align-items: center; gap: 12px; min-width: 0; }
.sys-icon-wrap {
  width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: rgba(20, 184, 166, 0.10); border: 1px solid rgba(20, 184, 166, 0.25); color: #0F766E;
}
.sys-icon-img { width: 100%; height: 100%; object-fit: contain; }
.sys-info { min-width: 0; }
.sys-label { margin: 0; font-family: 'Gloock', serif; font-size: 16px; font-weight: 400; color: #1E1B4B; line-height: 1.3; }
.sys-key { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #6B7280; }

.sys-status {
  margin: 0; display: flex; align-items: flex-start; gap: 6px;
  font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.4; color: #4B5563;
}
.sys-status .q-icon { margin-top: 1px; flex-shrink: 0; }
.sys-status--offered { color: #047857; }
.sys-status--deprecated { color: #92400E; }
.sys-status--noCode { color: #B91C1C; }

.sys-controls { display: flex; flex-direction: column; align-items: flex-start; gap: 0; }
/* Off state readable on a light card (Quasar draws it in the text colour at low opacity). */
.sys-controls :deep(.q-toggle__label) { font-family: 'Inter', sans-serif; font-size: 13px; color: #1E1B4B; }
.sys-controls :deep(.q-toggle__inner--falsy) { color: #6B7280; }
.sys-controls :deep(.q-toggle__inner--falsy .q-toggle__track) { opacity: 0.45; }
.sys-controls :deep(.q-toggle__inner--falsy .q-toggle__thumb::after) { background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); }

.sys-actions { display: flex; align-items: center; gap: 4px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 48px 16px; color: #4B5563; font-family: 'Inter', sans-serif; font-size: 14px; text-align: center;
}

@media (max-width: 1023px) {
  .sys-row { grid-template-columns: 1fr auto; }
  .sys-status { grid-column: 1 / -1; }
  .sys-controls { grid-column: 1; }
  .sys-actions { grid-column: 2; grid-row: 3; align-self: end; }
}
@media (max-width: 599px) {
  .gamesystems-page { padding: 12px; gap: 14px; }
  .sys-row { grid-template-columns: 1fr; padding: 14px; }
  .sys-controls, .sys-actions { grid-column: 1; grid-row: auto; }
  .sys-actions { justify-content: flex-end; }
}
</style>
