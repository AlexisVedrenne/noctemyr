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
        <section v-for="level in shownGroups" :key="level.stageId" class="pp-level" :class="{ 'pp-level--here': level.isCurrent }">
          <button
            v-if="showLevelHeads"
            type="button"
            class="pp-level-head"
            :aria-expanded="isOpen(levelKey(level.stageId))"
            @click="toggle(levelKey(level.stageId))"
          >
            <q-icon name="mdi-layers-outline" size="16px" class="pp-folder-icon" />
            <span class="pp-level-name">
              <span class="pp-level-map">{{ level.mapName }}</span>
              <span class="pp-level-sep" aria-hidden="true">›</span>
              <span>{{ level.levelName }}</span>
            </span>
            <span v-if="level.isCurrent" class="pp-here">{{ t('game.pinsPanel.here') }}</span>
            <span class="pp-count">{{ level.count }}</span>
            <q-icon name="mdi-chevron-down" size="18px" class="pp-chevron" :class="{ 'pp-chevron--open': isOpen(levelKey(level.stageId)) }" />
          </button>

          <template v-if="!showLevelHeads || isOpen(levelKey(level.stageId))">
            <section v-for="group in level.folders" :key="group.key" class="pp-group" :class="{ 'pp-group--folder': !!group.folder }">
              <button
                v-if="group.folder"
                type="button"
                class="pp-folder"
                :aria-expanded="isOpen(group.key)"
                @click="toggle(group.key)"
              >
                <q-icon :name="isOpen(group.key) ? 'mdi-folder-open-outline' : 'mdi-folder-outline'" size="16px" class="pp-folder-icon" />
                <span class="pp-folder-name">{{ group.folder }}</span>
                <span class="pp-count">{{ group.pins.length }}</span>
                <q-icon name="mdi-chevron-down" size="18px" class="pp-chevron" :class="{ 'pp-chevron--open': isOpen(group.key) }" />
              </button>

              <ul v-if="!group.folder || isOpen(group.key)" class="pp-pins">
                <li v-for="pin in group.pins" :key="pin.id" class="pp-pin" :class="{ 'pp-pin--hidden': !pin.isVisibleToPlayers }">
                  <!-- Click = centre the map on the pin (on another level: go there first) -->
                  <button
                    type="button"
                    class="pp-pin-main"
                    :aria-label="level.isCurrent
                      ? t('game.pinsPanel.focusAria', { title: pin.title || t('game.pinsPanel.noTitle') })
                      : t('game.pinsPanel.goToAria', { title: pin.title || t('game.pinsPanel.noTitle'), level: level.levelName })"
                    @click="onPinClick(pin, level.isCurrent)"
                  >
                    <span class="pp-type" :class="'pp-type--' + pinKind(pin)">
                      <q-icon :name="pinIcon(pin)" size="16px" />
                    </span>
                    <span class="pp-pin-text">
                      <span class="pp-pin-name">{{ pin.title || t('game.pinsPanel.noTitle') }}</span>
                      <span v-if="pin.isPickedUp || pin.triggerOnApproach || !pin.isVisibleToPlayers || pin.isPickupable" class="pp-tags">
                        <span v-if="!pin.isVisibleToPlayers" class="pp-tag pp-tag--hidden">
                          <q-icon name="mdi-eye-off-outline" size="12px" />{{ t('game.pinsPanel.tagHidden') }}
                        </span>
                        <span v-if="pin.triggerOnApproach" class="pp-tag pp-tag--approach">
                          <q-icon name="mdi-motion-sensor" size="12px" />{{ t('game.pinsPanel.tagApproach') }}<template v-if="pin.triggerMaxCount"> · {{ pin.triggerMaxCount }}×</template>
                        </span>
                        <span v-if="pin.isPickedUp" class="pp-tag pp-tag--picked">
                          <q-icon name="mdi-bag-personal-outline" size="12px" />{{ pin.pickedUpByCharacterName ? t('game.pinsPanel.tagPickedUpBy', { name: pin.pickedUpByCharacterName }) : t('game.pinsPanel.tagPickedUp') }}
                        </span>
                        <span v-else-if="pin.isPickupable" class="pp-tag">
                          <q-icon name="mdi-hand-back-left-outline" size="12px" />{{ t('game.pinsPanel.tagPickable') }}
                        </span>
                      </span>
                    </span>
                  </button>

                  <div class="pp-acts">
                    <button type="button" class="pp-act" :aria-label="t('game.pinsPanel.read')" @click="onRead(pin)">
                      <q-icon name="mdi-book-open-variant" size="16px" />
                      <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('game.pinsPanel.read') }}</q-tooltip>
                    </button>
                    <template v-if="isMJ">
                      <button
                        type="button"
                        class="pp-act"
                        :class="{ 'pp-act--on': pin.isVisibleToPlayers }"
                        :aria-label="pin.isVisibleToPlayers ? t('game.pinsPanel.tooltipHide') : t('game.pinsPanel.tooltipShow')"
                        @click="onToggleVisibility(pin)"
                      >
                        <q-icon :name="pin.isVisibleToPlayers ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="16px" />
                        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ pin.isVisibleToPlayers ? t('game.pinsPanel.tooltipHide') : t('game.pinsPanel.tooltipShow') }}</q-tooltip>
                      </button>
                      <button type="button" class="pp-act" :aria-label="t('common.tooltipEdit')" @click="onEdit(pin)">
                        <q-icon name="mdi-pencil-outline" size="16px" />
                        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipEdit') }}</q-tooltip>
                      </button>
                      <button type="button" class="pp-act pp-act--danger" :aria-label="t('common.tooltipDelete')" @click="onDelete(pin)">
                        <q-icon name="mdi-delete-outline" size="16px" />
                        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ t('common.tooltipDelete') }}</q-tooltip>
                      </button>
                    </template>
                  </div>
                </li>
              </ul>
            </section>
          </template>
        </section>
      </template>
    </div>

    <MapPinViewer v-model="viewerOpen" :pin="viewingPin" />
    <MapPinEditor v-model="editorOpen" :stageId="editingPin?.mapStageId ?? stageId" :pin="editingPin" @updated="editingPin = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { useCollapsedFolders } from 'src/composables/ui/useCollapsedFolders';
import MapPinViewer from './MapPinViewer.vue';
import MapPinEditor from './MapPinEditor.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

/**
 * Every pin of the campaign (GM panel), by map and level, the shown level first: click = centre the
 * map (another level: the GM's view goes there first), "Read" = its content.
 */
const props = defineProps<{ stageId: string; isMJ: boolean }>();
const emit = defineEmits<{ startPlacingPin: []; focusPoint: [x: number, y: number]; goToPoint: [stageId: string, x: number, y: number] }>();

const { t } = useI18n();
const $q = useQuasar();
const pinStore = MapPinStore();
const campaignStore = CampaignStore();

const mapStore = MapStore();
const search = ref('');

/** Every level of the campaign; the GM loads all their pins (REST: other levels send no live events). */
const allStageIds = computed(() => mapStore.maps.flatMap((m) => (m.stages ?? []).map((s) => s.id)));
watch(
  [() => campaignStore.currentCampaignId, () => allStageIds.value.join(',')],
  ([id]) => { if (id && props.isMJ) void pinStore.fetchByCampaign(id, allStageIds.value); },
  { immediate: true },
);

const visibleTo = (pins: MapPinDto[]) => (props.isMJ ? pins : pins.filter((p) => p.isVisibleToPlayers));
function matches(p: MapPinDto, q: string) {
  if (!q) return true;
  return (
    !!p.title?.toLowerCase().includes(q) ||
    (p.folder ?? '').toLowerCase().includes(q) ||
    (p.content ?? '').replace(/<[^>]+>/g, '').toLowerCase().includes(q)
  );
}

function levelName(s: { name?: string | null; level?: number | null }, mapName: string) {
  return s.name && s.name !== mapName ? s.name : t('game.scene.level', { n: s.level ?? 0 });
}

interface FolderGroup { key: string; folder: string; pins: MapPinDto[] }
interface LevelGroup { stageId: string; mapName: string; levelName: string; isCurrent: boolean; count: number; folders: FolderGroup[] }

/** Pins without a folder first, then the folders by name. */
function byFolder(stageId: string, pins: MapPinDto[]): FolderGroup[] {
  const groups = new Map<string, MapPinDto[]>();
  for (const pin of pins) {
    const key = pin.folder?.trim() ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(pin);
  }
  const byTitle = (a: MapPinDto, b: MapPinDto) => (a.title ?? '').localeCompare(b.title ?? '');
  return [...groups.entries()]
    .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
    .map(([folder, list]) => ({ key: `${stageId}|${folder}`, folder, pins: list.sort(byTitle) }));
}

/** Levels with pins (search applied when `q`): shown map first, shown level first, then from top to bottom. */
function buildGroups(q: string): LevelGroup[] {
  if (!props.isMJ) {
    const pins = visibleTo(pinStore.getPinsByStage(props.stageId)).filter((p) => matches(p, q));
    return pins.length ? [{ stageId: props.stageId, mapName: '', levelName: '', isCurrent: true, count: pins.length, folders: byFolder(props.stageId, pins) }] : [];
  }
  const maps = [...mapStore.maps].sort((a, b) => Number(b.id === mapStore.currentMapId) - Number(a.id === mapStore.currentMapId));
  const result: LevelGroup[] = [];
  for (const m of maps) {
    const stages = [...(m.stages ?? [])].sort((a, b) =>
      Number(b.id === props.stageId) - Number(a.id === props.stageId) || (b.level ?? 0) - (a.level ?? 0));
    for (const s of stages) {
      const pins = visibleTo(pinStore.getPinsByStage(s.id)).filter((p) => matches(p, q));
      if (!pins.length) continue;
      result.push({ stageId: s.id, mapName: m.name ?? '', levelName: levelName(s, m.name ?? ''), isCurrent: s.id === props.stageId, count: pins.length, folders: byFolder(s.id, pins) });
    }
  }
  return result;
}

const allGroups = computed(() => buildGroups(''));
const shownGroups = computed(() => buildGroups(search.value.toLowerCase().trim()));
const totalPins = computed(() => allGroups.value.reduce((n, g) => n + g.count, 0));
/** Level headings as soon as a pin lives on another level than the shown one. */
const showLevelHeads = computed(() => allGroups.value.some((g) => !g.isCurrent));

// Closed levels and folders, remembered on this device (per campaign), like the Actors panel.
const { collapsed, prune } = useCollapsedFolders(() => campaignStore.currentCampaignId, 'pin');
const levelKey = (stageId: string) => `level:${stageId}`;
const collapsibleKeys = computed(() => allGroups.value.flatMap((g) => [
  ...(showLevelHeads.value ? [levelKey(g.stageId)] : []),
  ...g.folders.filter((f) => f.folder).map((f) => f.key),
]));
watch(collapsibleKeys, (keys) => { if (keys.length) prune(keys); });
const isOpen = (key: string) => !collapsed.value.has(key);
function toggle(key: string) {
  const next = new Set(collapsed.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  collapsed.value = next;
}
const allCollapsed = computed(() => collapsibleKeys.value.length > 0 && collapsibleKeys.value.every((k) => collapsed.value.has(k)));
function toggleAll() {
  collapsed.value = allCollapsed.value ? new Set() : new Set(collapsibleKeys.value);
}

function onPinClick(pin: MapPinDto, onShownLevel: boolean) {
  if (onShownLevel) emit('focusPoint', pin.posX, pin.posY);
  else emit('goToPoint', pin.mapStageId, pin.posX, pin.posY);
}

function pinKind(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'pdf';
  if (pin.type === 'Image') return 'image';
  return 'text';
}
function pinIcon(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'mdi-file-pdf-box';
  if (pin.type === 'Image') return 'mdi-image-outline';
  return 'mdi-text-box-outline';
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

async function onToggleVisibility(pin: MapPinDto) {
  await pinStore.setVisibility(pin.id, pin.mapStageId, !pin.isVisibleToPlayers);
}

function onDelete(pin: MapPinDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.pinsPanel.deleteTitle'),
      message: t('game.pinsPanel.deleteMsg', { title: pin.title || t('game.pinsPanel.noTitle') }),
      confirmLabel: t('game.pinsPanel.deleteBtn'),
    },
  }).onOk(() => { void pinStore.deletePin(pin.id, pin.mapStageId); });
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

.pp-group--folder { border: 1px solid var(--line-soft); border-radius: 6px; background: rgba(4, 8, 15, 0.45); overflow: hidden; }
.pp-folder {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 8px 0 10px;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.pp-folder:hover { background: rgba(255, 255, 255, 0.03); }
.pp-folder:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
.pp-folder-icon { color: var(--gold); flex-shrink: 0; }
.pp-folder-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-display); font-size: 0.95rem; }
.pp-count { min-width: 20px; padding: 0 6px; border-radius: 10px; background: var(--night-2); color: var(--ink-muted); font-size: 0.6875rem; text-align: center; }
.pp-chevron { color: var(--ink-muted); transition: transform var(--sg-quick) var(--sg-ease); transform: rotate(-90deg); }
.pp-chevron--open { transform: none; }

.pp-pins { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }

/* One block per level: map › level heading, its folders and pins below */
.pp-level { display: flex; flex-direction: column; gap: 8px; }
.pp-level + .pp-level { margin-top: 6px; padding-top: 10px; border-top: 1px solid var(--line-soft); }
.pp-level-head {
  display: flex; align-items: center; gap: 8px; width: 100%;
  padding: 4px 2px; border: 0; background: none; color: var(--ink);
  font: inherit; text-align: left; cursor: pointer; border-radius: 4px;
}
.pp-level-head:hover .pp-level-name { color: var(--gold); }
.pp-level-head:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.pp-level-name { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 6px; overflow: hidden; white-space: nowrap; font-family: var(--font-display); font-size: 1rem; transition: color var(--sg-quick) var(--sg-ease); }
.pp-level-name > span { overflow: hidden; text-overflow: ellipsis; }
.pp-level-map { color: var(--ink-muted); flex-shrink: 1; }
.pp-level-sep { color: var(--ink-muted); flex-shrink: 0; }
.pp-here { flex-shrink: 0; padding: 1px 8px; border: 1px solid var(--gold-line); border-radius: 999px; color: var(--gold); font-size: 0.6875rem; }
.pp-group--folder .pp-pins { border-top: 1px solid var(--line-soft); }
.pp-pin { position: relative; display: flex; align-items: center; border-radius: 4px; }
.pp-group:not(.pp-group--folder) .pp-pin { border: 1px solid var(--line-soft); background: rgba(4, 8, 15, 0.45); margin-bottom: 6px; border-radius: 6px; }
.pp-pin:hover { background: rgba(255, 255, 255, 0.03); }
.pp-pin-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 6px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.pp-pin-main:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; border-radius: 4px; }
.pp-type {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #04080F;
  border: 2px solid var(--gold);
  color: var(--gold);
}
.pp-pin--hidden .pp-type { border-color: #9AA3B5; color: #9AA3B5; border-style: dashed; }
.pp-pin-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.pp-pin-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
.pp-pin--hidden .pp-pin-name { color: var(--ink-muted); }
.pp-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.pp-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 6px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  color: var(--ink-muted);
  font-size: 0.6875rem;
  line-height: 18px;
}
.pp-tag--hidden { color: #C3CAD9; }
.pp-tag--approach { color: #FDBA74; border-color: rgba(251, 146, 60, 0.4); }
.pp-tag--picked { color: #86EFAC; border-color: rgba(74, 222, 128, 0.35); }

/* Row actions: on hover / keyboard focus */
.pp-acts {
  position: absolute;
  right: 6px;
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
  transition: opacity var(--sg-quick) var(--sg-ease);
}
.pp-pin:hover .pp-acts, .pp-pin:focus-within .pp-acts { opacity: 1; pointer-events: auto; }
.pp-act {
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
.pp-act:hover { color: var(--ink); background: var(--night-2); }
.pp-act--on { color: var(--gold); }
.pp-act--danger:hover { color: var(--danger); }
.pp-act:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
</style>
