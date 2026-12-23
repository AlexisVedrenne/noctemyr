<template>
  <li
    class="mp-level"
    :class="{ 'mp-level--viewed': isViewed(map.id, stage), 'mp-level--players': stage.id === mapStore.activatedStageId }"
  >
    <button
      type="button"
      class="mp-level-main"
      :aria-current="isViewed(map.id, stage) ? 'true' : undefined"
      :aria-label="t('game.scenesPanel.viewLevel', { name: stage.name })"
      @click="viewStage(map.id, stage.level ?? 0)"
    >
      <q-icon :name="isViewed(map.id, stage) ? 'mdi-eye' : 'mdi-layers-outline'" size="16px" class="mp-level-icon" />
      <span class="mp-level-text">
        <span class="mp-level-name">{{ stage.name }}</span>
        <span class="mp-level-meta">{{ levelMeta(map, stage) }}</span>
      </span>
    </button>
    <span v-if="stage.id === mapStore.activatedStageId" class="mp-here">
      <q-icon name="mdi-account-group" size="14px" />{{ t('game.scenesPanel.badgePlayers') }}
    </span>
    <!-- On hover / focus, over the end of the row -->
    <div class="mp-level-acts">
      <button
        v-if="stage.id !== mapStore.activatedStageId"
        type="button"
        class="mp-show"
        :aria-label="t('game.scenesPanel.tooltipActivate', { name: stage.name })"
        @click="onActivateStage(stage)"
      >
        <q-icon name="mdi-account-arrow-right-outline" size="15px" />{{ t('game.scenesPanel.showToPlayers') }}
      </button>
      <button type="button" class="mp-act" :aria-label="t('game.scenesPanel.configureLevelName', { name: stage.name })" @click="onConfigureStage(map, stage)">
        <q-icon name="mdi-cog-outline" size="16px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipConfigureLevel') }}</q-tooltip>
      </button>
      <button type="button" class="mp-act mp-act--danger" :aria-label="t('game.scenesPanel.deleteLevelName', { name: stage.name })" @click="onDeleteStage(map, stage)">
        <q-icon name="mdi-delete-outline" size="16px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.scenesPanel.tooltipDeleteLevel') }}</q-tooltip>
      </button>
    </div>

    <q-menu context-menu class="sg-pop">
      <q-list dense style="min-width: 220px">
        <q-item-label header>{{ stage.name }}</q-item-label>
        <q-item v-close-popup clickable @click="viewStage(map.id, stage.level ?? 0)">
          <q-item-section avatar><q-icon name="mdi-eye-outline" size="18px" /></q-item-section>
          <q-item-section>{{ t('game.scenesPanel.viewShort') }}</q-item-section>
        </q-item>
        <q-item v-if="stage.id !== mapStore.activatedStageId" v-close-popup clickable @click="onActivateStage(stage)">
          <q-item-section avatar><q-icon name="mdi-account-arrow-right-outline" size="18px" /></q-item-section>
          <q-item-section>{{ t('game.scenesPanel.showToPlayers') }}</q-item-section>
        </q-item>
        <q-item v-close-popup clickable @click="onConfigureStage(map, stage)">
          <q-item-section avatar><q-icon name="mdi-cog-outline" size="18px" /></q-item-section>
          <q-item-section>{{ t('game.scenesPanel.tooltipConfigureLevel') }}</q-item-section>
        </q-item>
        <q-separator />
        <q-item v-close-popup clickable class="sg-danger" @click="onDeleteStage(map, stage)">
          <q-item-section avatar><q-icon name="mdi-delete-outline" size="18px" /></q-item-section>
          <q-item-section>{{ t('game.scenesPanel.tooltipDeleteLevel') }}</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </li>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { useScenes } from './useScenes';

/** A level of a map: view it, show it to the players, configure, delete (buttons and right click). */
defineProps<{ map: MapDto; stage: MapStageDto }>();

const { t } = useI18n();
const mapStore = MapStore();
const { isViewed, viewStage, onActivateStage, onConfigureStage, onDeleteStage } = useScenes();

/** "niv. 1 · 30 × 20 cases" (size in cells of the map's grid). */
function levelMeta(m: MapDto, s: MapStageDto): string {
  const g = m.gridSize && m.gridSize > 0 ? m.gridSize : 70;
  return t('game.scenesPanel.levelMeta', { level: s.level ?? 0, w: Math.round((s.width ?? 0) / g), h: Math.round((s.height ?? 0) / g) });
}
</script>

<style scoped src="./scenes.css"></style>

<style scoped>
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
/* Touch screens: no hover, everything stays shown */
@media (hover: none) {
  .mp-level-acts { opacity: 1; pointer-events: auto; }
  .mp-level-acts { position: static; transform: none; box-shadow: none; background: none; }
}
.mp-level-main:focus-visible, .mp-show:focus-visible { outline: none; box-shadow: var(--sg-focus); }
</style>
