<template>
  <div class="admin-panel">
    <div class="admin-toolbar">
      <p class="admin-intro">{{ t('admin.gameSystems.subtitle') }}</p>
    </div>

    <div v-if="state === 'loading' && !store.systems.length" class="admin-wait" role="status">
      <q-spinner-dots color="primary" size="40px" />
    </div>
    <div v-else-if="state === 'error'" class="seuil-list-empty" role="alert">
      <p>{{ errorMessage || t('admin.page.loadError') }}</p>
      <q-btn flat no-caps icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="$emit('reload')" />
    </div>

    <ol v-else-if="sortedSystems.length" class="admin-rows">
      <li
        v-for="(sys, index) in sortedSystems"
        :key="sys.id"
        class="admin-row sys-row"
        :class="{ 'sys-row--off': !offered(sys) }"
      >
        <div class="sys-icon" aria-hidden="true">
          <img v-if="meta.logo(sys.key)" :src="meta.logo(sys.key)!" alt="" />
          <q-icon v-else name="mdi-dice-d20-outline" size="22px" />
        </div>
        <div class="sys-who">
          <h3 class="sys-label">{{ gameSystemRegistry.getLabel(sys.key, sys.label) }}</h3>
          <div class="sys-key">{{ sys.key }}</div>
          <p v-if="meta.summary(sys.key)" class="sys-summary">{{ meta.summary(sys.key) }}</p>
        </div>

        <p class="sys-status" :class="`sys-status--${status(sys)}`">
          <q-icon :name="STATUS_ICON[status(sys)]" size="16px" />
          {{ t(`admin.gameSystems.status.${status(sys)}`) }}
        </p>

        <div class="sys-controls">
          <q-toggle
            :model-value="sys.isVisible"
            :label="t('admin.gameSystems.offered')"
            dark
            :disable="updating === sys.id || (!sys.hasImplementation && !sys.isVisible)"
            @update:model-value="(v: boolean) => patchField(sys, 'isVisible', v)"
          />
          <q-toggle
            :model-value="sys.isDeprecated"
            :label="t('admin.gameSystems.deprecated')"
            color="warning"
            dark
            :disable="updating === sys.id"
            @update:model-value="(v: boolean) => patchField(sys, 'isDeprecated', v)"
          />
        </div>

        <div class="sys-actions">
          <q-btn
            flat round
            icon="mdi-arrow-up"
            :disable="index === 0 || reordering"
            :aria-label="t('admin.gameSystems.moveUp', { name: gameSystemRegistry.getLabel(sys.key, sys.label) })"
            @click="move(index, -1)"
          >
            <q-tooltip>{{ t('admin.gameSystems.moveUpShort') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round
            icon="mdi-arrow-down"
            :disable="index === sortedSystems.length - 1 || reordering"
            :aria-label="t('admin.gameSystems.moveDown', { name: gameSystemRegistry.getLabel(sys.key, sys.label) })"
            @click="move(index, 1)"
          >
            <q-tooltip>{{ t('admin.gameSystems.moveDownShort') }}</q-tooltip>
          </q-btn>
          <q-btn
            flat no-caps
            icon="mdi-book-open-page-variant-outline"
            :label="t('admin.gameSystems.docs')"
            :aria-label="t('admin.gameSystems.docsAria', { name: gameSystemRegistry.getLabel(sys.key, sys.label) })"
            @click="openDocs(sys)"
          />
        </div>
      </li>
    </ol>

    <div v-else class="seuil-list-empty">
      <p>{{ t('admin.gameSystems.empty') }}</p>
    </div>
    <GameSystemInfoDialog v-model="docsOpen" :system="docsSystem" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { GameSystemStore } from 'src/stores/gameSystem';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import GameSystemInfoDialog from 'src/components/campaign/GameSystemInfoDialog.vue';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';

/**
 * Game systems offered to new campaigns (admin page, "Game systems" tab): offered / deprecated and
 * order. Name, logo, summary and rules ship with each system's code (read-only here).
 */
defineProps<{ state: 'loading' | 'ok' | 'error'; errorMessage?: string }>();
defineEmits<{ reload: [] }>();

type Status = 'offered' | 'hidden' | 'deprecated' | 'noCode';
const STATUS_ICON: Record<Status, string> = {
  offered: 'mdi-check-circle-outline',
  hidden: 'mdi-eye-off-outline',
  deprecated: 'mdi-archive-outline',
  noCode: 'mdi-code-tags',
};

const { t } = useI18n();
const meta = useSystemMeta();
const store = GameSystemStore();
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
      isVisible: field === 'isVisible' ? value : sys.isVisible,
      isDeprecated: field === 'isDeprecated' ? value : sys.isDeprecated,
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

const docsOpen = ref(false);
const docsSystem = ref<GameSystemDto | null>(null);
function openDocs(sys: GameSystemDto) {
  docsSystem.value = sys;
  docsOpen.value = true;
}
</script>

<style scoped lang="scss">
@use './admin-panel';

.sys-row {
  grid-template-columns: 44px minmax(0, 1fr) minmax(0, 1.4fr) auto auto;
  grid-template-areas: 'icon who status controls actions';
  gap: 12px 20px;
}
.sys-row--off .sys-icon, .sys-row--off .sys-who { opacity: 0.6; }
.sys-icon {
  grid-area: icon; width: 44px; height: 44px; border-radius: 50%; overflow: hidden;
  display: grid; place-items: center;
  border: 2px solid var(--gold-line); background: var(--night-0); color: var(--gold);
}
.sys-icon img { width: 100%; height: 100%; object-fit: contain; }
.sys-who { grid-area: who; min-width: 0; }
.sys-label { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 1.3rem; line-height: 1.15; color: var(--ink); }
.sys-key { margin-top: 2px; font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
.sys-summary { margin: 6px 0 0; font-size: 0.8125rem; line-height: 1.45; color: var(--ink-muted); }
.sys-status {
  grid-area: status; margin: 0; display: flex; align-items: flex-start; gap: 6px;
  font-size: 0.8125rem; line-height: 1.45; color: var(--ink-muted);
}
.sys-status .q-icon { margin-top: 2px; flex-shrink: 0; }
.sys-status--offered { color: #4ADE80; }
.sys-status--deprecated { color: #FBBF24; }
.sys-status--noCode { color: #FCA5A5; }
.sys-controls { grid-area: controls; display: flex; flex-direction: column; align-items: flex-start; }
.sys-controls :deep(.q-toggle__label) { color: var(--ink); font-size: 0.8125rem; }
.sys-actions { grid-area: actions; display: flex; align-items: center; gap: 4px; }

@media (max-width: 1023px) {
  .sys-row {
    grid-template-columns: 44px minmax(0, 1fr) auto;
    grid-template-areas: 'icon who who' 'status status status' 'controls controls controls' 'actions actions actions';
  }
  .sys-actions { gap: 0; justify-content: flex-end; }
}
</style>
