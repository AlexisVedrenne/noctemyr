<template>
  <div class="mp">
    <!-- Search, new map, export / import -->
    <div class="mp-tools">
      <label class="mp-search">
        <q-icon name="mdi-magnify" size="18px" class="mp-search-icon" />
        <input
          v-model="search"
          type="search"
          :placeholder="t('game.scenesPanel.searchPlaceholder')"
          :aria-label="t('game.scenesPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="mp-clear" :aria-label="t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </label>
      <button type="button" class="mp-create" :aria-label="t('game.scenesPanel.tooltipNewMap')" @click="onCreateMap">
        <q-icon name="mdi-plus" size="18px" />{{ t('game.scenesPanel.btnNewMap') }}
      </button>
      <button type="button" class="mp-icon" :aria-label="t('game.scenesPanel.tooltipExportImport')" @click="onExportImport">
        <q-icon name="mdi-swap-vertical" size="18px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipExportImport') }}</q-tooltip>
      </button>
    </div>

    <div class="mp-list">
      <div v-if="filteredMaps.length === 0" class="mp-empty">
        <q-icon name="mdi-map-outline" size="36px" class="mp-empty-icon" aria-hidden="true" />
        <p class="mp-empty-title">{{ search ? t('game.scenesPanel.noMatch') : t('game.scenesPanel.emptyTitle') }}</p>
        <p v-if="!search" class="mp-empty-text">{{ t('game.scenesPanel.emptySub') }}</p>
      </div>

      <article
        v-for="m in filteredMaps"
        :key="m.id"
        class="mp-map"
        :class="{ 'mp-map--open': !!expanded[m.id], 'mp-map--players': hasPlayers(m), 'mp-map--current': m.id === mapStore.currentMapId }"
      >
        <header class="mp-map-head">
          <button
            type="button"
            class="mp-map-toggle"
            :aria-expanded="!!expanded[m.id]"
            :aria-label="t('game.scenesPanel.toggleLevels', { name: m.name })"
            @click="expanded[m.id] = !expanded[m.id]"
          >
            <span class="mp-thumb">
              <img v-if="thumbOf(m)" :src="thumbOf(m)!" alt="" />
              <q-icon v-else name="mdi-map-outline" size="20px" />
            </span>
            <span class="mp-map-text">
              <span class="mp-map-name">{{ m.name }}</span>
              <span class="mp-map-meta">{{ m.stages?.length ?? 0 }} {{ t('game.scenesPanel.stageWord', m.stages?.length ?? 0) }}</span>
            </span>
            <span v-if="hasPlayers(m)" class="sg-chip sg-chip--gold mp-chip">
              <q-icon name="mdi-account-group" size="13px" />{{ t('game.scenesPanel.badgeActive') }}
            </span>
            <q-icon name="mdi-chevron-down" size="20px" class="mp-chevron" />
          </button>
          <div class="mp-acts">
            <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.tooltipAddStage')" @click="onAddStage(m.id)">
              <q-icon name="mdi-layers-plus" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipAddStage') }}</q-tooltip>
            </button>
            <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.tooltipConfigureMap')" @click="onConfigureMap(m)">
              <q-icon name="mdi-cog-outline" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipConfigureMap') }}</q-tooltip>
            </button>
            <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.scenesPanel.tooltipDeleteMap')" @click="onDeleteMap(m)">
              <q-icon name="mdi-delete-outline" size="16px" />
              <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipDeleteMap') }}</q-tooltip>
            </button>
          </div>
        </header>

        <!-- Levels like a building's floors: the highest on top -->
        <ol v-if="expanded[m.id]" class="mp-levels" :aria-label="t('game.scenesPanel.levelsOf', { name: m.name })">
          <li
            v-for="s in levelsTopDown(m)"
            :key="s.id"
            class="mp-level"
            :class="{ 'mp-level--viewed': isViewed(m.id, s), 'mp-level--players': s.id === mapStore.activatedStageId }"
          >
            <button
              type="button"
              class="mp-level-main"
              :aria-current="isViewed(m.id, s) ? 'true' : undefined"
              :aria-label="t('game.scenesPanel.viewLevel', { name: s.name })"
              @click="viewStage(m.id, s.level ?? 0)"
            >
              <q-icon :name="isViewed(m.id, s) ? 'mdi-eye' : 'mdi-layers-outline'" size="16px" class="mp-level-icon" />
              <span class="mp-level-text">
                <span class="mp-level-name">{{ s.name }}</span>
                <span class="mp-level-meta">{{ levelMeta(m, s) }}</span>
              </span>
            </button>
            <span v-if="s.id === mapStore.activatedStageId" class="mp-here">
              <q-icon name="mdi-account-group" size="14px" />{{ t('game.scenesPanel.badgePlayers') }}
            </span>
            <!-- On hover / focus, over the end of the row -->
            <div class="mp-level-acts">
              <button
                v-if="s.id !== mapStore.activatedStageId"
                type="button"
                class="mp-show"
                :aria-label="t('game.scenesPanel.tooltipActivate', { name: s.name })"
                @click="onActivateStage(s)"
              >
                <q-icon name="mdi-account-arrow-right-outline" size="15px" />{{ t('game.scenesPanel.showToPlayers') }}
              </button>
              <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.configureLevelName', { name: s.name })" @click="onConfigureStage(m, s)">
                <q-icon name="mdi-cog-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipConfigureLevel') }}</q-tooltip>
              </button>
              <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.scenesPanel.deleteLevelName', { name: s.name })" @click="onDeleteStage(m, s)">
                <q-icon name="mdi-delete-outline" size="16px" />
                <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipDeleteLevel') }}</q-tooltip>
              </button>
            </div>

            <q-menu context-menu class="sg-pop">
              <q-list dense style="min-width: 220px">
                <q-item-label header>{{ s.name }}</q-item-label>
                <q-item v-close-popup clickable @click="viewStage(m.id, s.level ?? 0)">
                  <q-item-section avatar><q-icon name="mdi-eye-outline" size="18px" /></q-item-section>
                  <q-item-section>{{ t('game.scenesPanel.viewShort') }}</q-item-section>
                </q-item>
                <q-item v-if="s.id !== mapStore.activatedStageId" v-close-popup clickable @click="onActivateStage(s)">
                  <q-item-section avatar><q-icon name="mdi-account-arrow-right-outline" size="18px" /></q-item-section>
                  <q-item-section>{{ t('game.scenesPanel.showToPlayers') }}</q-item-section>
                </q-item>
                <q-item v-close-popup clickable @click="onConfigureStage(m, s)">
                  <q-item-section avatar><q-icon name="mdi-cog-outline" size="18px" /></q-item-section>
                  <q-item-section>{{ t('game.scenesPanel.tooltipConfigureLevel') }}</q-item-section>
                </q-item>
                <q-separator />
                <q-item v-close-popup clickable class="sg-danger" @click="onDeleteStage(m, s)">
                  <q-item-section avatar><q-icon name="mdi-delete-outline" size="18px" /></q-item-section>
                  <q-item-section>{{ t('game.scenesPanel.tooltipDeleteLevel') }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </li>
          <li v-if="!m.stages?.length" class="mp-level-empty">{{ t('game.scenesPanel.stageEmpty') }}</li>
        </ol>
      </article>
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
import MapForm from '../../form/map/MapForm.vue';
import MapStageForm from '../../form/map/MapStageForm.vue';
import MapConfigDialog from '../../map/MapConfigDialog.vue';
import MapExportDialog from '../../map/MapExportDialog.vue';
import MapStageConfigDialog from '../../map/MapStageConfigDialog.vue';
import ConfirmDeleteDialog from '../../form/ConfirmDeleteDialog.vue';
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

const filteredMaps = computed(() => {
  const s = search.value.trim().toLowerCase();
  if (!s) return mapStore.maps;
  return mapStore.maps.filter((m) => m.name?.toLowerCase().includes(s));
});

/** Levels like a building's floors: the highest on top (same order as the level menu of the top bar). */
function levelsTopDown(m: MapDto): MapStageDto[] {
  return [...(m.stages ?? [])].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
}

/** Image of the map: its lowest level with one. */
function thumbOf(m: MapDto): string | null {
  const s = [...(m.stages ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).find((x) => x.mediaFileId);
  return s?.mediaFileId ? mediaUrl(s.mediaFileId, true) : null;
}

function hasPlayers(m: MapDto): boolean {
  return !!m.stages?.some((s) => s.id === mapStore.activatedStageId);
}

/** "niv. 1 · 30 × 20 cases" (size in cells of the map's grid). */
function levelMeta(m: MapDto, s: MapStageDto): string {
  const g = m.gridSize && m.gridSize > 0 ? m.gridSize : 70;
  return t('game.scenesPanel.levelMeta', { level: s.level ?? 0, w: Math.round((s.width ?? 0) / g), h: Math.round((s.height ?? 0) / g) });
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

/** The new map opens for the GM (its first level may already have its image). */
function onCreateMap() {
  $q.dialog({ component: MapForm }).onOk((id: string) => {
    if (id) mapStore.setCurrentMap(id);
  });
}
function onAddStage(mapId: string) {
  // The store reloads the maps itself after creating the level.
  expanded.value[mapId] = true;
  $q.dialog({ component: MapStageForm, componentProps: { idMap: mapId } });
}

function onConfigureMap(m: MapDto) {
  $q.dialog({ component: MapConfigDialog, componentProps: { map: m } });
}

function onConfigureStage(m: MapDto, s: MapStageDto) {
  $q.dialog({ component: MapStageConfigDialog, componentProps: { stage: s, idMap: m.id } });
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
  const consequences = [
    t('game.scenesPanel.deleteMapLevels', m.stages?.length ?? 0),
    t('game.scenesPanel.deleteMapMedia'),
  ];
  if (hasPlayers(m)) consequences.push(t('game.scenesPanel.deletePlayersMoved'));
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
  $q.dialog({ component: MapExportDialog }).onOk(() => {
    if (campaign.currentCampaignId) void mapStore.fetchAll(campaign.currentCampaignId);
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
.mp {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}

/* Toolbar (same look as the Actors panel) */
.mp-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.mp-search {
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.mp-search:focus-within { border-color: var(--gold); }
.mp-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.mp-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.mp-search input::placeholder { color: var(--ink-muted); }
.mp-search input::-webkit-search-cancel-button { display: none; }
.mp-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.mp-clear:hover { color: var(--ink); }
.mp-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.mp-create:hover { background: var(--gold-hover); }
.mp-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.mp-icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.mp-icon:hover { color: var(--gold); border-color: var(--line); }

/* List */
.mp-list { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.mp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 40px 20px; text-align: center; }
.mp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.mp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.mp-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }

/* A map */
.mp-map { border: 1px solid var(--line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.45); overflow: hidden; }
.mp-map--current { border-color: rgba(255, 255, 255, 0.16); }
.mp-map--players { border-color: var(--line); }
.mp-map-head { position: relative; display: flex; align-items: center; }
.mp-map-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 8px 8px 8px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.mp-map-toggle:hover { background: rgba(16, 33, 74, 0.5); }
.mp-thumb {
  width: 64px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
}
.mp-thumb img { width: 100%; height: 100%; object-fit: cover; }
.mp-map-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mp-map-name { font-family: var(--font-display); font-size: 1.05rem; line-height: 1.15; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-map-meta { font-size: 0.6875rem; color: var(--ink-muted); }
.mp-chip { flex-shrink: 0; }
.mp-chevron { flex-shrink: 0; color: var(--ink-muted); transition: transform var(--sg-in) var(--sg-ease); }
.mp-map--open .mp-chevron { transform: rotate(180deg); }

/* Map / level actions: on hover or focus, over the end of the row */
.mp-acts {
  position: absolute;
  right: 30px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 4px;
  background: var(--night-1);
  box-shadow: -12px 0 12px var(--night-1);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}
.mp-map-head:hover .mp-acts, .mp-map-head:focus-within .mp-acts { opacity: 1; pointer-events: auto; }
.mp-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.mp-act:hover { color: var(--ink); background: var(--night-2); }
.mp-act--danger:hover { color: var(--danger); }

/* Levels */
.mp-levels { list-style: none; margin: 0; padding: 4px 0; border-top: 1px solid var(--line-soft); background: rgba(4, 8, 15, 0.35); }
.mp-level { position: relative; display: flex; align-items: center; gap: 6px; padding: 2px 8px 2px 4px; }
.mp-level:hover, .mp-level:focus-within { background: rgba(16, 33, 74, 0.55); }
.mp-level--viewed { background: var(--night-2); }
.mp-level--viewed::before { content: ''; position: absolute; left: 0; top: 6px; bottom: 6px; width: 3px; border-radius: 0 2px 2px 0; background: var(--ink-muted); }
.mp-level--players::before { background: var(--gold); }
.mp-level-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px 6px 10px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.mp-level-icon { flex-shrink: 0; color: var(--ink-muted); }
.mp-level--viewed .mp-level-icon { color: var(--ink); }
.mp-level-text { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.mp-level-name { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-level-meta { font-size: 0.6875rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.mp-here { flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; padding-right: 4px; font-size: 0.6875rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--gold); }
.mp-level-acts {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 4px;
  background: var(--night-1);
  box-shadow: -12px 0 12px var(--night-1);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}
.mp-level:hover .mp-level-acts, .mp-level:focus-within .mp-level-acts { opacity: 1; pointer-events: auto; }
.mp-show {
  flex-shrink: 0;
  height: 28px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--gold-line);
  border-radius: 4px;
  background: none;
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 0.8125rem;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s;
}
.mp-show:hover { background: rgba(253, 200, 0, 0.12); }
.mp-level-empty { padding: 8px 14px; font-size: 0.75rem; color: var(--ink-muted); }

/* Touch screens: no hover, everything stays shown */
@media (hover: none) {
  .mp-acts, .mp-level-acts { opacity: 1; pointer-events: auto; }
  .mp-level-acts { position: static; transform: none; box-shadow: none; background: none; }
}

.mp-search:focus-within, .mp-create:focus-visible, .mp-icon:focus-visible, .mp-map-toggle:focus-visible,
.mp-act:focus-visible, .mp-level-main:focus-visible, .mp-show:focus-visible { outline: none; box-shadow: var(--sg-focus); }
</style>
