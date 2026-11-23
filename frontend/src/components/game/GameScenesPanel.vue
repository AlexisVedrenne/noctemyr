<template>
  <div class="scenes-panel">

    <!-- Search + Créer -->
    <div class="panel-toolbar">
      <div class="search-wrapper">
        <q-icon name="mdi-magnify" size="16px" class="search-icon" />
        <input
          v-model="search"
          class="search-input"
          :placeholder="$t('game.scenesPanel.searchPlaceholder')"
          :aria-label="$t('game.scenesPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="search-clear" :aria-label="$t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <button type="button" class="btn-create" :aria-label="$t('game.scenesPanel.tooltipNewMap')" @click="onCreateMap">
        <q-icon name="mdi-plus" size="16px" />
        <span>{{ $t('game.scenesPanel.btnNewMap') }}</span>
        <q-tooltip>{{ $t('game.scenesPanel.tooltipNewMap') }}</q-tooltip>
      </button>
      <button type="button" class="btn-icon" :aria-label="$t('game.scenesPanel.tooltipExportImport')" @click="onExportImport">
        <q-icon name="mdi-swap-vertical" size="16px" />
        <q-tooltip>{{ $t('game.scenesPanel.tooltipExportImport') }}</q-tooltip>
      </button>
    </div>

    <!-- Cycle jour / nuit -->
    <template v-if="mapStore.currentStage">
      <div class="section-divider" />
      <div class="daynnight-row">
        <div class="section-label">
          <q-icon name="mdi-weather-sunset" size="14px" class="label-icon" />
          {{ $t('game.scenesPanel.dayNightLabel') }}
          <span class="section-level">{{ mapStore.currentStage.name }}</span>
        </div>
        <q-toggle
          :model-value="mapStore.currentStage.dayNightEnabled ?? false"
          color="accent"
          dense
          :aria-label="$t('game.scenesPanel.dayNightAria', { name: mapStore.currentStage.name })"
          @update:model-value="onToggleDayNight"
        />
      </div>
    </template>

    <div class="section-divider" />

    <!-- Liste des cartes -->
    <div class="map-list">

      <div v-if="filteredMaps.length === 0" class="empty-state">
        <q-icon name="mdi-map-outline" size="28px" class="empty-icon" />
        <div class="empty-text">{{ $t('game.scenesPanel.emptyTitle') }}</div>
        <div class="empty-sub">{{ $t('game.scenesPanel.emptySub') }}</div>
      </div>

      <q-expansion-item
        v-for="m in filteredMaps"
        :key="m.id"
        :model-value="!!expanded[m.id]"
        @update:model-value="(open: boolean) => (expanded[m.id] = open)"
        dark
        dense
        expand-icon="mdi-chevron-down"
        expanded-icon="mdi-chevron-up"
        :toggle-aria-label="$t('game.scenesPanel.toggleLevels', { name: m.name })"
        class="map-expansion"
        :class="{ 'map-expansion--has-active': m.stages?.some(s => s.id === mapStore.activatedStageId) }"
      >
        <template #header>
          <div class="map-thumb">
            <q-img
              v-if="m.stages?.[0]?.mediaFileId"
              :src="mediaUrl(m.stages[0].mediaFileId, true)"
              class="thumb-img"
              ratio="1"
            />
            <q-icon v-else name="mdi-map" size="18px" class="thumb-icon" />
          </div>

          <div class="map-info">
            <div class="map-name">{{ m.name }}</div>
            <div class="map-meta">{{ m.stages?.length ?? 0 }} {{ $t('game.scenesPanel.stageWord', m.stages?.length ?? 0) }}</div>
          </div>

          <div class="map-badges">
            <span v-if="m.stages?.some(s => s.id === mapStore.activatedStageId)" class="badge-active">
              <q-icon name="mdi-broadcast" size="10px" />
              {{ $t('game.scenesPanel.badgeActive') }}
            </span>
          </div>

          <div class="map-actions" @click.stop>
            <button type="button" class="action-btn" :aria-label="$t('game.scenesPanel.tooltipAddStage')" @click="onAddStage(m.id)">
              <q-icon name="mdi-plus" size="15px" />
              <q-tooltip>{{ $t('game.scenesPanel.tooltipAddStage') }}</q-tooltip>
            </button>
            <button type="button" class="action-btn" :aria-label="$t('game.scenesPanel.tooltipConfigureMap')" @click="onConfigureMap(m)">
              <q-icon name="mdi-cog-outline" size="15px" />
              <q-tooltip>{{ $t('game.scenesPanel.tooltipConfigureMap') }}</q-tooltip>
            </button>
            <button type="button" class="action-btn action-btn--danger" :aria-label="$t('game.scenesPanel.tooltipDeleteMap')" @click="onDeleteMap(m)">
              <q-icon name="mdi-delete-outline" size="15px" />
              <q-tooltip>{{ $t('game.scenesPanel.tooltipDeleteMap') }}</q-tooltip>
            </button>
          </div>
        </template>

        <!-- Stages -->
        <div class="stages-list">
          <div
            v-for="s in sortedStages(m)"
            :key="s.id"
            class="stage-item"
            :class="{
              'stage-item--current': isViewed(m.id, s),
              'stage-item--activated': s.id === mapStore.activatedStageId,
            }"
            role="button"
            tabindex="0"
            :aria-current="isViewed(m.id, s) ? 'true' : undefined"
            :aria-label="$t('game.scenesPanel.viewLevel', { name: s.name })"
            @click="viewStage(m.id, s.level ?? 0)"
            @keydown.enter.self="viewStage(m.id, s.level ?? 0)"
          >
            <q-icon :name="isViewed(m.id, s) ? 'mdi-eye-outline' : 'mdi-layers-outline'" size="14px" class="stage-icon" />
            <q-tooltip :delay="500">{{ $t('game.scenesPanel.viewLevel', { name: s.name }) }}</q-tooltip>
            <div class="stage-info">
              <div class="stage-name">{{ s.name }}</div>
              <div class="stage-meta">{{ $t('game.scenesPanel.stageLevelMeta', { level: s.level, w: s.width, h: s.height }) }}</div>
            </div>

            <div class="stage-badges">
              <span v-if="s.id === mapStore.activatedStageId" class="badge-players">
                <q-icon name="mdi-account-group" size="10px" />
                {{ $t('game.scenesPanel.badgePlayers') }}
              </span>
            </div>

            <div class="stage-actions" @click.stop>
              <button
                v-if="s.id !== mapStore.activatedStageId"
                type="button"
                class="action-btn action-btn--primary"
                :aria-label="$t('game.scenesPanel.tooltipActivate', { name: s.name })"
                @click="onActivateStage(s)"
              >
                <q-icon name="mdi-account-arrow-right-outline" size="14px" />
                <q-tooltip>{{ $t('game.scenesPanel.tooltipActivate', { name: s.name }) }}</q-tooltip>
              </button>
              <button type="button" class="action-btn" :aria-label="$t('game.scenesPanel.tooltipConfigureLevel')" @click="onConfigureStage(m, s)">
                <q-icon name="mdi-cog-outline" size="14px" />
                <q-tooltip>{{ $t('game.scenesPanel.tooltipConfigureLevel') }}</q-tooltip>
              </button>
              <button type="button" class="action-btn action-btn--danger" :aria-label="$t('game.scenesPanel.tooltipDeleteLevel')" @click="onDeleteStage(m, s)">
                <q-icon name="mdi-delete-outline" size="14px" />
                <q-tooltip>{{ $t('game.scenesPanel.tooltipDeleteLevel') }}</q-tooltip>
              </button>
            </div>

            <q-menu context-menu>
              <div class="ctx-menu">
                <button type="button" class="ctx-item" @click="onConfigureStage(m, s)">
                  <q-icon name="mdi-cog-outline" size="14px" />
                  {{ $t('game.scenesPanel.tooltipConfigureLevel') }}
                </button>
                <div class="ctx-divider" />
                <button type="button" class="ctx-item ctx-item--danger" @click="onDeleteStage(m, s)">
                  <q-icon name="mdi-delete-outline" size="14px" />
                  {{ $t('game.scenesPanel.tooltipDeleteLevel') }}
                </button>
              </div>
            </q-menu>
          </div>

          <div v-if="!m.stages?.length" class="stage-empty">
            {{ $t('game.scenesPanel.stageEmpty') }}
          </div>
        </div>
      </q-expansion-item>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MapForm from '../form/map/MapForm.vue';
import MapStageForm from '../form/map/MapStageForm.vue';
import MapConfigDialog from '../map/MapConfigDialog.vue';
import MapExportDialog from '../map/MapExportDialog.vue';
import MapStageConfigDialog from '../map/MapStageConfigDialog.vue';
import ConfirmDeleteDialog from '../form/ConfirmDeleteDialog.vue';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();
const $q = useQuasar();
const campaign = CampaignStore();
const mapStore = MapStore();
const search = ref('');

// Open maps in the list; the map being looked at is always opened (a new map included).
const expanded = ref<Record<string, boolean>>({});
watch(() => mapStore.currentMapId, (id) => { if (id) expanded.value[id] = true; }, { immediate: true });
async function onToggleDayNight(val: boolean) {
  const stage = mapStore.currentStage;
  if (!stage || !campaign.currentCampaignId) return;
  try {
    await mapStore.saveStageConfig({ ...stage, dayNightEnabled: val }, campaign.currentCampaignId);
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

const filteredMaps = computed(() => {
  const s = search.value.trim().toLowerCase();
  if (!s) return mapStore.maps;
  return mapStore.maps.filter((m) => m.name?.toLowerCase().includes(s));
});

function sortedStages(m: MapDto): MapStageDto[] {
  return [...(m.stages ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
}

function isViewed(mapId: string, s: MapStageDto) {
  return mapId === mapStore.currentMapId && s.level === mapStore.currentStageLevel;
}

/** Shows a level to the GM only; the players stay where they are. */
function viewStage(mapId: string, level: number) {
  if (mapStore.currentMapId !== mapId) mapStore.setCurrentMap(mapId);
  mapStore.currentStageLevel = level;
}

async function onActivateStage(s: MapStageDto) {
  await mapStore.activateStageForAll(s.id);
}

/** The new map opens for the GM, so they can give its level an image right away. */
function onCreateMap() {
  $q.dialog({ component: MapForm }).onOk((id: string) => {
    if (id) mapStore.setCurrentMap(id);
  });
}
function onAddStage(mapId: string) {
  // The store reloads the maps itself after creating the level.
  dialog.showDialogComponent(MapStageForm, () => {}, { idMap: mapId } as unknown as Record<string, unknown>);
}

function onConfigureMap(m: MapDto) {
  dialog.showDialogComponent(MapConfigDialog, () => {}, { map: m });
}

function onConfigureStage(m: MapDto, s: MapStageDto) {
  dialog.showDialogComponent(MapStageConfigDialog, () => {}, { stage: s, idMap: m.id } as unknown as Record<string, unknown>);
}

/** Runs a deletion; a refusal is shown (the store throws). */
async function runDelete(action: () => Promise<void>) {
  try {
    await action();
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

/** A map takes all its levels with it: say what goes, and that the players move; type its name. */
function onDeleteMap(m: MapDto) {
  const name = m.name ?? '';
  const playersThere = !!m.stages?.some((s) => s.id === mapStore.activatedStageId);
  const consequences = [
    t('game.scenesPanel.deleteMapLevels', m.stages?.length ?? 0),
    t('game.scenesPanel.deleteMapMedia'),
  ];
  if (playersThere) consequences.push(t('game.scenesPanel.deletePlayersMoved'));
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.scenesPanel.deleteMapTitle'),
      message: t('game.scenesPanel.deleteMapMsg', { name }),
      confirmLabel: t('game.scenesPanel.deleteMapBtn'),
      consequences,
      confirmName: name,
    },
  }).onOk(() => {
    const campaignId = campaign.currentCampaignId;
    if (campaignId) void runDelete(() => mapStore.deleteMap(m.id, campaignId));
  });
}

function onExportImport() {
  dialog.showDialogComponent(MapExportDialog, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  });
}

function onDeleteStage(m: MapDto, s: MapStageDto) {
  const consequences = [t('game.scenesPanel.deleteLevelContent'), t('game.scenesPanel.deleteLevelFog')];
  if (s.id === mapStore.activatedStageId) consequences.push(t('game.scenesPanel.deletePlayersMoved'));
  if ((m.stages?.length ?? 0) <= 1) consequences.push(t('game.scenesPanel.deleteLastLevel'));
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.scenesPanel.deleteStageTitle'),
      message: t('game.scenesPanel.deleteStageMsg', { name: s.name, map: m.name }),
      confirmLabel: t('game.scenesPanel.deleteStageBtn'),
      consequences,
    },
  }).onOk(() => {
    const campaignId = campaign.currentCampaignId;
    if (campaignId) void runDelete(() => mapStore.deleteStage(s.id, campaignId));
  });
}
</script>

<style scoped>
/* ─── Panel wrapper ─────────────────────────────────── */
.scenes-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* ─── Toolbar (search + create) ─────────────────────── */
.panel-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 12px 10px;
}

.search-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 8px;
  padding: 6px 10px;
  transition: border-color 150ms;
}
.search-wrapper:focus-within {
  border-color: rgba(99, 102, 241, 0.55);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}

.search-icon { color: rgba(165, 180, 252, 0.45); flex-shrink: 0; }

.search-input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #EEF2FF;
  min-width: 0;
}
.search-input::placeholder { color: rgba(165, 180, 252, 0.30); }

.search-clear {
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.40);
  display: flex;
  align-items: center;
  padding: 0;
  transition: color 120ms;
}
.search-clear:hover { color: rgba(165, 180, 252, 0.80); }

.btn-create {
  display: flex;
  align-items: center;
  gap: 5px;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 10px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
  transition: box-shadow 150ms, transform 150ms;
  white-space: nowrap;
}
.btn-create:hover {
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.50);
  transform: translateY(-1px);
}

.btn-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.18);
  color: rgba(165, 180, 252, 0.65);
  border-radius: 8px;
  padding: 6px;
  cursor: pointer;
  transition: background 120ms, color 120ms;
  flex-shrink: 0;
}
.btn-icon:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A78BFA;
}

/* ─── Divider ────────────────────────────────────────── */
.section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  margin: 0;
}

/* ─── Day/Night row ──────────────────────────────────── */
.daynnight-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: rgba(245, 158, 11, 0.05);
}

.section-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.60);
}
.label-icon { color: #FBBF24; opacity: 0.85; }

/* ─── Map list ───────────────────────────────────────── */
.map-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px 0 8px;
}

/* ─── Empty state ────────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 20px;
  text-align: center;
}
.empty-icon { color: rgba(165, 180, 252, 0.20); }
.empty-text {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: rgba(238, 242, 255, 0.50);
}
.empty-sub {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.35);
}

/* ─── Map expansion item ─────────────────────────────── */
.map-expansion {
  margin: 0 8px 4px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(167, 139, 250, 0.12);
  background: rgba(30, 27, 75, 0.35);
}

.map-expansion--has-active {
  border-left: 2px solid rgba(245, 158, 11, 0.60);
}

/* Override Quasar q-item header */
.map-expansion :deep(.q-item) {
  padding: 8px 10px;
  min-height: unset;
  background: transparent;
  color: #EEF2FF;
  gap: 8px;
  transition: background 150ms;
}
.map-expansion :deep(.q-item:hover) {
  background: rgba(99, 102, 241, 0.08);
}
.map-expansion :deep(.q-expansion-item__toggle-icon) {
  color: rgba(165, 180, 252, 0.35);
  font-size: 16px;
  transition: color 150ms;
}
.map-expansion :deep(.q-item:hover .q-expansion-item__toggle-icon) {
  color: rgba(165, 180, 252, 0.70);
}
.map-expansion :deep(.q-item__section--side) {
  padding-left: 0;
}
.map-expansion :deep(.q-expansion-item__content) {
  background: transparent;
}

.map-thumb {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  overflow: hidden;
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(167, 139, 250, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.thumb-img { width: 100%; height: 100%; object-fit: cover; }
.thumb-icon { color: rgba(165, 180, 252, 0.40); }

.map-info { flex: 1; min-width: 0; }
.map-name {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.map-meta {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: #A5B4FC;
  margin-top: 1px;
}

.map-badges { display: flex; align-items: center; gap: 4px; }

.badge-active {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  color: #FBBF24;
  background: rgba(251, 191, 36, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.25);
  border-radius: 6px;
  padding: 2px 6px;
}

/* Map actions — visibles au hover */
.map-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* ─── Action buttons ─────────────────────────────────── */
.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #A5B4FC;
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.action-btn:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
}
.action-btn--primary { color: #A5B4FC; }
.action-btn--primary:hover {
  background: rgba(99, 102, 241, 0.20);
  color: #818CF8;
}
.action-btn--danger { color: #FCA5A5; }
.action-btn--danger:hover {
  background: rgba(239, 68, 68, 0.15);
  color: #F87171;
}

/* ─── Stages list ────────────────────────────────────── */
.stages-list {
  border-top: 1px solid rgba(167, 139, 250, 0.08);
  background: rgba(15, 14, 26, 0.30);
  padding: 4px 0;
}

.stage-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 16px;
  cursor: pointer;
  transition: background 120ms;
  position: relative;
}
.stage-item:hover { background: rgba(99, 102, 241, 0.08); }
.stage-item:focus-visible { outline: 2px solid #A5B4FC; outline-offset: -2px; }
.section-level {
  margin-left: 6px;
  font-weight: 500;
  text-transform: none;
  letter-spacing: 0;
  color: #C7D2FE;
}

.stage-item--current {
  background: rgba(99, 102, 241, 0.12);
}
.stage-item--current .stage-name { color: #818CF8; }

.stage-item--activated {
  background: rgba(245, 158, 11, 0.07);
}
.stage-item--activated .stage-icon { color: #FBBF24; }

.stage-icon {
  color: rgba(165, 180, 252, 0.35);
  flex-shrink: 0;
  transition: color 120ms;
}
.stage-item:hover .stage-icon { color: rgba(165, 180, 252, 0.65); }

.stage-info { flex: 1; min-width: 0; }
.stage-name {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  color: rgba(238, 242, 255, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 120ms;
}
.stage-meta {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: #A5B4FC;
  margin-top: 1px;
}

.stage-badges { display: flex; align-items: center; }

.badge-players {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  color: #34D399;
  background: rgba(52, 211, 153, 0.10);
  border: 1px solid rgba(52, 211, 153, 0.22);
  border-radius: 6px;
  padding: 1px 5px;
}

/* Stage actions — visibles au hover */
.stage-actions {
  display: flex;
  align-items: center;
  gap: 1px;
}

.stage-empty {
  padding: 8px 16px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.30);
  font-style: italic;
}

/* ─── Context menu ───────────────────────────────────── */
.ctx-menu {
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  padding: 4px;
  min-width: 160px;
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: 7px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.ctx-item:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #EEF2FF;
}
.ctx-item--danger { color: rgba(248, 113, 113, 0.70); }
.ctx-item--danger:hover {
  background: rgba(239, 68, 68, 0.12);
  color: #F87171;
}
.ctx-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  margin: 4px 6px;
}

/* ─── Scrollbar ──────────────────────────────────────── */
.map-list::-webkit-scrollbar { width: 4px; }
.map-list::-webkit-scrollbar-track { background: transparent; }
.map-list::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}
.map-list::-webkit-scrollbar-thumb:hover { background: rgba(167, 139, 250, 0.35); }
</style>
