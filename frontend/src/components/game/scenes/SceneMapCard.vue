<template>
  <article
    class="mp-map"
    :class="{ 'mp-map--open': open, 'mp-map--players': hasPlayers(map), 'mp-map--current': map.id === mapStore.currentMapId }"
  >
    <header class="mp-map-head">
      <button
        type="button"
        class="mp-map-toggle"
        :aria-expanded="open"
        :aria-label="t('game.scenesPanel.toggleLevels', { name: map.name })"
        @click="open = !open"
      >
        <span class="mp-thumb">
          <img v-if="thumbOf(map)" :src="thumbOf(map)!" alt="" />
          <q-icon v-else name="mdi-map-outline" size="20px" />
        </span>
        <span class="mp-map-text">
          <span class="mp-map-name">{{ map.name }}</span>
          <span class="mp-map-meta">{{ map.stages?.length ?? 0 }} {{ t('game.scenesPanel.stageWord', map.stages?.length ?? 0) }}</span>
        </span>
        <span v-if="hasPlayers(map)" class="sg-chip sg-chip--gold mp-chip">
          <q-icon name="mdi-account-group" size="13px" />{{ t('game.scenesPanel.badgeActive') }}
        </span>
        <q-icon name="mdi-chevron-down" size="20px" class="mp-chevron" />
      </button>
      <div class="mp-acts">
        <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.tooltipAddStage')" @click="addStage(map.id)">
          <q-icon name="mdi-layers-plus" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipAddStage') }}</q-tooltip>
        </button>
        <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.tooltipConfigureMap')" @click="onConfigureMap(map)">
          <q-icon name="mdi-cog-outline" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipConfigureMap') }}</q-tooltip>
        </button>
        <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.scenesPanel.tooltipDeleteMap')" @click="onDeleteMap(map)">
          <q-icon name="mdi-delete-outline" size="16px" />
          <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipDeleteMap') }}</q-tooltip>
        </button>
      </div>
    </header>

    <!-- Levels like a building's floors: the highest on top -->
    <ol v-if="open" class="mp-levels" :aria-label="t('game.scenesPanel.levelsOf', { name: map.name })">
      <SceneLevelRow v-for="s in levelsTopDown(map)" :key="s.id" :map="map" :stage="s" />
      <li v-if="!map.stages?.length" class="mp-level-empty">{{ t('game.scenesPanel.stageEmpty') }}</li>
    </ol>
  </article>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import SceneLevelRow from './SceneLevelRow.vue';
import { useScenes } from './useScenes';

/** A map of the campaign; open, it shows its levels. */
defineProps<{ map: MapDto }>();
const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();
const mapStore = MapStore();
const { hasPlayers, onAddStage, onConfigureMap, onDeleteMap } = useScenes();

/** Levels like a building's floors: the highest on top (same order as the level menu of the top bar). */
function levelsTopDown(m: MapDto): MapStageDto[] {
  return [...(m.stages ?? [])].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
}

/** Image of the map: its lowest level with one. */
function thumbOf(m: MapDto): string | null {
  const s = [...(m.stages ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).find((x) => x.mediaFileId);
  return s?.mediaFileId ? mediaUrl(s.mediaFileId, true) : null;
}

function addStage(mapId: string) {
  open.value = true;
  onAddStage(mapId);
}
</script>

<style scoped src="./scenes.css"></style>

<style scoped>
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
/* Levels */
.mp-levels { list-style: none; margin: 0; padding: 4px 0; border-top: 1px solid var(--line-soft); background: rgba(4, 8, 15, 0.35); }
.mp-level-empty { padding: 8px 14px; font-size: 0.75rem; color: var(--ink-muted); }
/* Touch screens: no hover, everything stays shown */
@media (hover: none) {
  .mp-acts { opacity: 1; pointer-events: auto; }
}
.mp-map-toggle:focus-visible { outline: none; box-shadow: var(--sg-focus); }
</style>
