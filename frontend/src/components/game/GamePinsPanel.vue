<template>
  <div class="pins-panel">

    <!-- Toolbar -->
    <div class="panel-toolbar">
      <div class="search-wrapper">
        <q-icon name="mdi-magnify" size="16px" class="search-icon" />
        <input
          v-model="search"
          class="search-input"
          :placeholder="$t('game.pinsPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="search-clear" :aria-label="$t('game.scenesPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <button v-if="isMJ" type="button" class="btn-create" :aria-label="$t('game.pinsPanel.tooltipPlace')" @click="startPlacingPin">
        <q-icon name="mdi-map-marker-plus" size="16px" />
        <q-tooltip>{{ $t('game.pinsPanel.tooltipPlace') }}</q-tooltip>
      </button>
    </div>

    <!-- Placement banner -->
    <transition name="banner-slide">
      <div v-if="placingPin" class="placement-banner">
        <span class="placement-pulse" />
        <span class="placement-text">{{ $t('game.pinsPanel.placingText') }}</span>
      </div>
    </transition>

    <div class="section-divider" />

    <!-- Empty states -->
    <div v-if="basePins.length === 0" class="empty-state">
      <q-icon name="mdi-map-marker-off-outline" size="28px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.pinsPanel.emptyTitle') }}</div>
      <div class="empty-sub">{{ isMJ ? $t('game.pinsPanel.emptySubMJ') : $t('game.pinsPanel.emptySubPlayer') }}</div>
    </div>

    <div v-else-if="filteredPins.length === 0" class="empty-state">
      <q-icon name="mdi-magnify-remove-outline" size="28px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.pinsPanel.noResultTitle') }}</div>
      <div class="empty-sub">{{ $t('game.pinsPanel.noResultSub') }}</div>
    </div>

    <!-- Liste -->
    <div v-else class="pins-list">
      <template v-for="group in groupedPins" :key="group.folder || '__ungrouped__'">

        <!-- Folder header -->
        <div
          v-if="group.folder"
          class="folder-header"
          @click="toggleFolder(group.folder)"
        >
          <q-icon
            :name="isFolderOpen(group.folder) ? 'mdi-folder-open' : 'mdi-folder'"
            size="14px"
            class="folder-icon"
          />
          <span class="folder-name">{{ group.folder }}</span>
          <span class="folder-count">{{ group.pins.length }}</span>
          <q-icon
            :name="isFolderOpen(group.folder) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
            size="14px"
            class="folder-chevron"
          />
        </div>

        <!-- Pin rows -->
        <template v-if="!group.folder || isFolderOpen(group.folder)">
          <div
            v-for="pin in group.pins"
            :key="pin.id"
            class="pin-row"
            :class="{ 'pin-row--indented': !!group.folder }"
            @click="onPinClick(pin)"
          >
            <div class="pin-accent-bar" :class="pinBarClass(pin)" />

            <div class="pin-icon-wrap">
              <q-icon :name="pinIcon(pin)" size="15px" :style="{ color: pinIconColor(pin) }" />
            </div>

            <div class="pin-body">
              <div class="pin-name" :class="{ 'pin-name--dimmed': !pin.isVisibleToPlayers }">
                {{ pin.title || $t('game.pinsPanel.noTitle') }}
              </div>
              <div v-if="pin.isPickedUp || pin.triggerOnApproach || !pin.isVisibleToPlayers" class="pin-tags">
                <span v-if="pin.isPickedUp" class="pin-tag pin-tag--pickedup">
                  <q-icon name="mdi-bag-personal" size="9px" />
                  {{ pin.pickedUpByCharacterName ? $t('game.pinsPanel.tagPickedUpBy', { name: pin.pickedUpByCharacterName }) : $t('game.pinsPanel.tagPickedUp') }}
                </span>
                <span v-if="pin.triggerOnApproach" class="pin-tag pin-tag--approach">
                  <q-icon name="mdi-motion-sensor" size="9px" />
                  {{ $t('game.pinsPanel.tagApproach') }}<template v-if="pin.triggerMaxCount"> · {{ pin.triggerMaxCount }}x</template>
                </span>
                <span v-if="!pin.isVisibleToPlayers" class="pin-tag pin-tag--hidden">
                  <q-icon name="mdi-eye-off-outline" size="9px" />
                  {{ $t('game.pinsPanel.tagHidden') }}
                </span>
              </div>
            </div>

            <div v-if="isMJ" class="pin-actions" @click.stop>
              <button
                type="button"
                class="action-btn"
                :class="pin.isVisibleToPlayers ? 'action-btn--visible' : 'action-btn--hidden'"
                :aria-label="pin.isVisibleToPlayers ? $t('game.pinsPanel.tooltipHide') : $t('game.pinsPanel.tooltipShow')"
                @click="onToggleVisibility(pin)"
              >
                <q-icon :name="pin.isVisibleToPlayers ? 'mdi-eye-outline' : 'mdi-eye-off-outline'" size="14px" />
                <q-tooltip>{{ pin.isVisibleToPlayers ? $t('game.pinsPanel.tooltipHide') : $t('game.pinsPanel.tooltipShow') }}</q-tooltip>
              </button>
              <button type="button" class="action-btn" :aria-label="$t('common.tooltipEdit')" @click="onEdit(pin)">
                <q-icon name="mdi-pencil-outline" size="14px" />
                <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
              </button>
              <button type="button" class="action-btn action-btn--danger" :aria-label="$t('common.tooltipDelete')" @click="onDelete(pin)">
                <q-icon name="mdi-delete-outline" size="14px" />
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </button>
            </div>
          </div>
        </template>
      </template>
    </div>

    <!-- Viewer -->
    <MapPinViewer v-model="viewerOpen" :pin="viewingPin" />

    <!-- Editor -->
    <MapPinEditor
      v-model="editorOpen"
      :stageId="stageId"
      :pin="editingPin"
      @created="onCreated"
      @updated="onUpdated"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import MapPinViewer from './MapPinViewer.vue';
import MapPinEditor from './MapPinEditor.vue';
import { Dialog } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

const { t } = useI18n();

const props = defineProps<{
  stageId: string;
  isMJ: boolean;
}>();

const search = ref('');
const emit = defineEmits<{ (e: 'startPlacingPin'): void }>();
const pinStore = MapPinStore();

const basePins = computed(() =>
  props.isMJ
    ? pinStore.getPinsByStage(props.stageId)
    : pinStore.getPinsByStage(props.stageId).filter((p) => p.isVisibleToPlayers),
);

const filteredPins = computed(() => {
  const q = (search.value ?? '').toLowerCase().trim();
  if (!q) return basePins.value;
  return basePins.value.filter(
    (p) =>
      p.title?.toLowerCase().includes(q) ||
      (p.content ?? '').replace(/<[^>]+>/g, '').toLowerCase().includes(q),
  );
});

const groupedPins = computed(() => {
  const groups = new Map<string, MapPinDto[]>();
  for (const pin of filteredPins.value) {
    const key = pin.folder ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(pin);
  }
  const result: Array<{ folder: string; pins: MapPinDto[] }> = [];
  const ungrouped = groups.get('');
  if (ungrouped) result.push({ folder: '', pins: ungrouped });
  const named = [...groups.entries()]
    .filter(([k]) => k !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [folder, pins] of named) result.push({ folder, pins });
  return result;
});

const closedFolders = ref(new Set<string>());
function isFolderOpen(folder: string) { return !closedFolders.value.has(folder); }
function toggleFolder(folder: string) {
  if (closedFolders.value.has(folder)) closedFolders.value.delete(folder);
  else closedFolders.value.add(folder);
  closedFolders.value = new Set(closedFolders.value);
}

function pinIcon(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'mdi-file-pdf-box';
  if (pin.type === 'Image') return 'mdi-image-outline';
  return 'mdi-text-box-outline';
}
function pinIconColor(pin: MapPinDto) {
  if (pin.type === 'PDF') return '#F87171';
  if (pin.type === 'Image') return '#FBBF24';
  return '#A78BFA';
}
function pinBarClass(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'bar--pdf';
  if (pin.type === 'Image') return 'bar--image';
  return 'bar--text';
}

const placingPin = ref(false);
function startPlacingPin() {
  placingPin.value = true;
  emit('startPlacingPin');
}

const viewerOpen = ref(false);
const viewingPin = ref<MapPinDto | null>(null);
function onPinClick(pin: MapPinDto) {
  viewingPin.value = pin;
  viewerOpen.value = true;
}

const editorOpen = ref(false);
const editingPin = ref<MapPinDto | null>(null);
function onEdit(pin: MapPinDto) {
  editingPin.value = pin;
  editorOpen.value = true;
}
function onCreated(pin: MapPinDto) {
  placingPin.value = false;
  viewingPin.value = pin;
  viewerOpen.value = false;
}
function onUpdated() { editingPin.value = null; }

async function onToggleVisibility(pin: MapPinDto) {
  await pinStore.setVisibility(pin.id, props.stageId, !pin.isVisibleToPlayers);
}

function onDelete(pin: MapPinDto) {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.pinsPanel.deleteTitle'),
      message: t('game.pinsPanel.deleteMsg', { title: pin.title || t('game.pinsPanel.noTitle') }),
      confirmLabel: t('game.pinsPanel.deleteBtn'),
    },
  }).onOk(() => { void pinStore.deletePin(pin.id, props.stageId); });
}
</script>

<style scoped>
/* ─── Panel ──────────────────────────────────────────── */
.pins-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* ─── Toolbar ────────────────────────────────────────── */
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
  justify-content: center;
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
  transition: box-shadow 150ms, transform 150ms;
  flex-shrink: 0;
}
.btn-create:hover {
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.50);
  transform: translateY(-1px);
}

/* ─── Placement banner ───────────────────────────────── */
.placement-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 12px 8px;
  padding: 7px 12px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(99, 102, 241, 0.25);
}

.placement-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #818CF8;
  flex-shrink: 0;
  animation: pulse-anim 1.5s ease-in-out infinite;
}

@keyframes pulse-anim {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.75); }
}

.placement-text {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  color: #818CF8;
  line-height: 1.3;
}

.banner-slide-enter-active,
.banner-slide-leave-active {
  transition: opacity 200ms ease, transform 200ms ease-out;
}
.banner-slide-enter-from,
.banner-slide-leave-to { opacity: 0; transform: translateY(-6px); }

/* ─── Divider ────────────────────────────────────────── */
.section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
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

/* ─── List ───────────────────────────────────────────── */
.pins-list {
  flex: 1;
  overflow-y: auto;
}
.pins-list::-webkit-scrollbar { width: 4px; }
.pins-list::-webkit-scrollbar-track { background: transparent; }
.pins-list::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}

/* ─── Folder header ──────────────────────────────────── */
.folder-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  cursor: pointer;
  background: rgba(251, 191, 36, 0.04);
  border-bottom: 1px solid rgba(251, 191, 36, 0.08);
  transition: background 150ms;
  user-select: none;
}
.folder-header:hover { background: rgba(251, 191, 36, 0.08); }

.folder-icon { color: #FBBF24; opacity: 0.80; flex-shrink: 0; }
.folder-name {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #FBBF24;
  flex: 1;
}
.folder-count {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  background: rgba(251, 191, 36, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.20);
  color: #FBBF24;
  padding: 0 5px;
  border-radius: 8px;
  min-width: 18px;
  text-align: center;
}
.folder-chevron { color: rgba(251, 191, 36, 0.40); flex-shrink: 0; }

/* ─── Pin row ────────────────────────────────────────── */
.pin-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 0;
  cursor: pointer;
  border-bottom: 1px solid rgba(167, 139, 250, 0.06);
  transition: background 150ms;
  min-height: 42px;
  position: relative;
}
.pin-row--indented { padding-left: 8px; }
.pin-row:hover { background: rgba(99, 102, 241, 0.07); }


/* Accent bar gauche — couleur par type */
.pin-accent-bar {
  width: 3px;
  align-self: stretch;
  border-radius: 0 2px 2px 0;
  flex-shrink: 0;
  min-height: 26px;
}
.bar--text  { background: #A78BFA; }
.bar--image { background: #FBBF24; }
.bar--pdf   { background: #F87171; }

.pin-icon-wrap {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(167, 139, 250, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.pin-body { flex: 1; min-width: 0; }

.pin-name {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.pin-name--dimmed { color: rgba(238, 242, 255, 0.45); }

.pin-tags {
  display: flex;
  gap: 4px;
  margin-top: 3px;
  flex-wrap: wrap;
}

.pin-tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-family: 'Inter', sans-serif;
  font-size: 9px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 5px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.pin-tag--approach {
  background: rgba(251, 191, 36, 0.10);
  color: #FBBF24;
  border: 1px solid rgba(251, 191, 36, 0.20);
}
.pin-tag--hidden {
  background: rgba(165, 180, 252, 0.08);
  color: rgba(165, 180, 252, 0.50);
  border: 1px solid rgba(165, 180, 252, 0.15);
}
.pin-tag--pickedup {
  background: rgba(52, 211, 153, 0.08);
  color: #34D399;
  border: 1px solid rgba(52, 211, 153, 0.20);
}

/* ─── Pin actions ────────────────────────────────────── */
.pin-actions {
  display: flex;
  gap: 1px;
  flex-shrink: 0;
}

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
.action-btn:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }
.action-btn--visible { color: #FBBF24; }
.action-btn--visible:hover { background: rgba(251, 191, 36, 0.12); color: #FCD34D; }
.action-btn--hidden { color: rgba(165, 180, 252, 0.35); }
.action-btn--danger { color: rgba(248, 113, 113, 0.50); }
.action-btn--danger:hover { background: rgba(239, 68, 68, 0.15); color: #F87171; }
</style>
