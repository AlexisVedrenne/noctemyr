<template>
  <div class="pp">
    <!-- Search, place a pin -->
    <div class="pp-tools">
      <label class="pp-search">
        <q-icon name="mdi-magnify" size="18px" class="pp-search-icon" />
        <input
          v-model="search"
          type="search"
          :placeholder="t('game.pinsPanel.searchPlaceholder')"
          :aria-label="t('game.pinsPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="pp-clear" :aria-label="t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </label>
      <button v-if="isMJ" type="button" class="pp-create" :aria-label="t('game.pinsPanel.tooltipPlace')" @click="emit('startPlacingPin')">
        <q-icon name="mdi-map-marker-plus-outline" size="18px" />{{ t('game.pinsPanel.btnPlace') }}
      </button>
    </div>

    <div v-if="collapsibleKeys.length > 1" class="pp-subbar">
      <button type="button" class="pp-text-btn" @click="toggleAll">
        <q-icon :name="allCollapsed ? 'mdi-unfold-more-horizontal' : 'mdi-unfold-less-horizontal'" size="16px" />
        {{ allCollapsed ? t('game.pinsPanel.expandAll') : t('game.pinsPanel.collapseAll') }}
      </button>
    </div>

    <div class="pp-list">
      <div v-if="totalPins === 0 || shownGroups.length === 0" class="pp-empty">
        <q-icon :name="totalPins === 0 ? 'mdi-map-marker-off-outline' : 'mdi-magnify-remove-outline'" size="36px" class="pp-empty-icon" aria-hidden="true" />
        <p class="pp-empty-title">{{ totalPins === 0 ? t('game.pinsPanel.emptyTitle') : t('game.pinsPanel.noResultTitle') }}</p>
        <p class="pp-empty-text">
          {{ totalPins === 0 ? (isMJ ? t('game.pinsPanel.emptySubMJ') : t('game.pinsPanel.emptySubPlayer')) : t('game.pinsPanel.noResultSub') }}
        </p>
      </div>

      <template v-else>
        <!-- One block per level (map › level), the shown level first -->
        <PinLevel
          v-for="level in shownGroups"
          :key="level.stageId"
          :level="level"
          :headed="showLevelHeads"
          :collapsed="collapsed"
          :isMJ="isMJ"
          @toggle="toggle"
          @open="onPinClick($event, level.isCurrent)"
          @read="onRead"
          @edit="onEdit"
        />
      </template>
    </div>

    <MapPinViewer v-model="viewerOpen" :pin="viewingPin" />
    <MapPinEditor v-model="editorOpen" :stageId="editingPin?.mapStageId ?? stageId" :pin="editingPin" @updated="editingPin = null" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import MapPinViewer from './MapPinViewer.vue';
import MapPinEditor from './MapPinEditor.vue';
import PinLevel from './PinLevel.vue';
import { usePinFolding } from './usePinFolding';
import { usePinGroups } from './usePinGroups';

/**
 * Every pin of the campaign (GM panel), by map and level, the shown level first: click = centre the
 * map (another level: the GM's view goes there first), "Read" = its content.
 */
const props = defineProps<{ stageId: string; isMJ: boolean }>();
const emit = defineEmits<{ startPlacingPin: []; focusPoint: [x: number, y: number]; goToPoint: [stageId: string, x: number, y: number] }>();

const { t } = useI18n();
const { search, allGroups, shownGroups, totalPins, showLevelHeads } = usePinGroups(props);
const { collapsed, collapsibleKeys, allCollapsed, toggle, toggleAll } = usePinFolding(allGroups, showLevelHeads);

function onPinClick(pin: MapPinDto, onShownLevel: boolean) {
  if (onShownLevel) emit('focusPoint', pin.posX, pin.posY);
  else emit('goToPoint', pin.mapStageId, pin.posX, pin.posY);
}

const viewerOpen = ref(false);
const viewingPin = ref<MapPinDto | null>(null);
function onRead(pin: MapPinDto) {
  viewingPin.value = pin;
  viewerOpen.value = true;
}

const editorOpen = ref(false);
const editingPin = ref<MapPinDto | null>(null);
function onEdit(pin: MapPinDto) {
  editingPin.value = pin;
  editorOpen.value = true;
}
</script>

<style scoped>
.pp {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
/* Toolbar (same look as the Actors and Maps panels) */
.pp-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.pp-search {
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
.pp-search:focus-within { border-color: var(--gold); }
.pp-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.pp-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.pp-search input::placeholder { color: var(--ink-muted); }
.pp-search input::-webkit-search-cancel-button { display: none; }
.pp-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.pp-clear:hover { color: var(--ink); }
.pp-create {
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
.pp-create:hover { background: var(--gold-hover); }
.pp-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.pp-subbar { display: flex; justify-content: flex-end; padding: 6px 12px 0; flex-shrink: 0; }
.pp-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  border: 0;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}
.pp-text-btn:hover { color: var(--gold); }
/* List */
.pp-list { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.pp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 40px 20px; text-align: center; }
.pp-empty-icon { color: var(--gold-line); opacity: 0.7; }
.pp-empty-title { margin: 4px 0 0; font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); }
.pp-empty-text { margin: 0; font-size: 0.75rem; color: var(--ink-muted); }
</style>
