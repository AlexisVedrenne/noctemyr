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
        />
        <button v-if="search" class="search-clear" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <button class="btn-create" @click="onCreateMap">
        <q-icon name="mdi-plus" size="16px" />
        <span>{{ $t('game.scenesPanel.btnNewMap') }}</span>
        <q-tooltip>{{ $t('game.scenesPanel.tooltipNewMap') }}</q-tooltip>
      </button>
      <button class="btn-icon" @click="onExportImport">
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
        </div>
        <q-toggle
          :model-value="mapStore.currentStage.dayNightEnabled ?? false"
          color="accent"
          dense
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
        :default-opened="m.id === mapStore.currentMapId"
        dark
        dense
        expand-icon="mdi-chevron-down"
        expanded-icon="mdi-chevron-up"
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
            <button class="action-btn" @click="onAddStage(m.id)">
              <q-icon name="mdi-plus" size="15px" />
              <q-tooltip>{{ $t('game.scenesPanel.tooltipAddStage') }}</q-tooltip>
            </button>
            <button class="action-btn" @click="onConfigureMap(m)">
              <q-icon name="mdi-cog-outline" size="15px" />
              <q-tooltip>{{ $t('game.scenesPanel.tooltipConfigure') }}</q-tooltip>
            </button>
            <button class="action-btn action-btn--danger" @click="onDeleteMap(m)">
              <q-icon name="mdi-delete-outline" size="15px" />
              <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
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
              'stage-item--current': m.id === mapStore.currentMapId && s.level === mapStore.currentStageLevel,
              'stage-item--activated': s.id === mapStore.activatedStageId,
            }"
            @click="activateStage(m.id, s.level ?? 0)"
          >
            <q-icon name="mdi-layers-outline" size="14px" class="stage-icon" />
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
              <button class="action-btn action-btn--primary" @click="onActivateStage(s)">
                <q-icon name="mdi-broadcast" size="14px" />
                <q-tooltip>{{ $t('game.scenesPanel.tooltipActivate') }}</q-tooltip>
              </button>
              <button class="action-btn" @click="onConfigureStage(m, s)">
                <q-icon name="mdi-cog-outline" size="14px" />
                <q-tooltip>{{ $t('game.scenesPanel.tooltipConfigure') }}</q-tooltip>
              </button>
              <button class="action-btn action-btn--danger" @click="onDeleteStage(s)">
                <q-icon name="mdi-delete-outline" size="14px" />
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </button>
            </div>

            <q-menu context-menu>
              <div class="ctx-menu">
                <button class="ctx-item" @click="onConfigureStage(m, s)">
                  <q-icon name="mdi-cog-outline" size="14px" />
                  {{ $t('game.scenesPanel.tooltipConfigure') }}
                </button>
                <div class="ctx-divider" />
                <button class="ctx-item ctx-item--danger" @click="onDeleteStage(s)">
                  <q-icon name="mdi-delete-outline" size="14px" />
                  {{ $t('common.tooltipDelete') }}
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
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MapForm from '../form/map/MapForm.vue';
import MapStageForm from '../form/map/MapStageForm.vue';
import MapConfigDialog from '../map/MapConfigDialog.vue';
import MapExportDialog from '../map/MapExportDialog.vue';
import MapStageConfigDialog from '../map/MapStageConfigDialog.vue';
import dialog from 'src/plugin/dialog';
import { mediaUrl } from 'src/utils/mediaUrl';

const { t } = useI18n();
const campaign = CampaignStore();
const mapStore = MapStore();
const search = ref('');
async function onToggleDayNight(val: boolean) {
  const stage = mapStore.currentStage;
  if (!stage || !campaign.currentCampaignId) return;
  await mapStore.saveStageConfig({ ...stage, dayNightEnabled: val }, campaign.currentCampaignId);
}

const filteredMaps = computed(() => {
  const s = search.value.trim().toLowerCase();
  if (!s) return mapStore.maps;
  return mapStore.maps.filter((m) => m.name?.toLowerCase().includes(s));
});

function sortedStages(m: MapDto): MapStageDto[] {
  return [...(m.stages ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
}

function activateStage(mapId: string, level: number) {
  if (mapStore.currentMapId !== mapId) mapStore.setCurrentMap(mapId);
  mapStore.currentStageLevel = level;
}

async function onActivateStage(s: MapStageDto) {
  await mapStore.activateStageForAll(s.id);
}

function onCreateMap() {
  dialog.showDialogComponent(MapForm, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  });
}

function onAddStage(mapId: string) {
  dialog.showDialogComponent(MapStageForm, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  }, { idMap: mapId } as unknown as Record<string, unknown>);
}

function onConfigureMap(m: MapDto) {
  dialog.showDialogComponent(MapConfigDialog, () => {}, { map: m });
}

function onConfigureStage(m: MapDto, s: MapStageDto) {
  dialog.showDialogComponent(MapStageConfigDialog, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  }, { stage: s, idMap: m.id } as unknown as Record<string, unknown>);
}

function onDeleteMap(m: MapDto) {
  dialog.showDialog(
    t('game.scenesPanel.deleteMapTitle'),
    t('game.scenesPanel.deleteMapMsg', { name: m.name }),
    t('game.scenesPanel.deleteMapBtn'),
    async () => {
      if (campaign.currentCampaignId) await mapStore.deleteMap(m.id, campaign.currentCampaignId);
    },
    t('game.scenesPanel.deletingMapMsg', { name: m.name }),
  );
}

function onExportImport() {
  dialog.showDialogComponent(MapExportDialog, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  });
}

function onDeleteStage(s: MapStageDto) {
  dialog.showDialog(
    t('game.scenesPanel.deleteStageTitle'),
    t('game.scenesPanel.deleteStageMsg', { name: s.name }),
    t('game.scenesPanel.deleteStageBtn'),
    async () => {
      if (campaign.currentCampaignId) await mapStore.deleteStage(s.id, campaign.currentCampaignId);
    },
    t('game.scenesPanel.deletingStageMsg', { name: s.name }),
  );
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
  color: rgba(165, 180, 252, 0.45);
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
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms;
}
.map-expansion :deep(.q-item:hover) .map-actions {
  opacity: 1;
  pointer-events: auto;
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
  color: rgba(165, 180, 252, 0.50);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.action-btn:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
}
.action-btn--primary { color: rgba(99, 102, 241, 0.70); }
.action-btn--primary:hover {
  background: rgba(99, 102, 241, 0.20);
  color: #818CF8;
}
.action-btn--danger { color: rgba(248, 113, 113, 0.50); }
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
  font-size: 10px;
  color: rgba(165, 180, 252, 0.35);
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
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms;
}
.stage-item:hover .stage-actions {
  opacity: 1;
  pointer-events: auto;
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
