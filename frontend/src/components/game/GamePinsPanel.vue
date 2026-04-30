<template>
  <div class="pins-panel q-pa-md">
    <!-- Header -->
    <div class="row items-center q-gutter-sm">
      <q-input
        v-model="search"
        dense
        standout="bg-secondary"
        placeholder="Rechercher une épingle"
        clearable
        class="col"
      >
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <q-btn
        flat round dense size="sm"
        icon="add"
        color="accent"
        @click="startPlacingPin"
      >
        <q-tooltip>Placer une épingle sur la carte</q-tooltip>
      </q-btn>
    </div>

    <!-- Placement banner -->
    <transition name="banner-slide">
      <div v-if="placingPin" class="placement-banner">
        <span class="placement-pulse" />
        <span class="placement-text">Cliquez sur la carte pour placer l'épingle</span>
      </div>
    </transition>

    <q-separator dark />

    <!-- Empty state -->
    <div v-if="basePins.length === 0" class="pins-empty">
      <div class="pins-empty-icon-wrap">
        <q-icon name="push_pin" size="26px" class="pins-empty-icon" />
      </div>
      <div class="pins-empty-title">Aucune épingle</div>
      <div class="pins-empty-sub">
        {{ isMJ ? 'Cliquez + pour en placer une sur la carte' : 'Aucune épingle visible ici' }}
      </div>
    </div>

    <!-- No results from search -->
    <div v-else-if="filteredPins.length === 0" class="pins-empty">
      <div class="pins-empty-icon-wrap">
        <q-icon name="search_off" size="26px" class="pins-empty-icon" />
      </div>
      <div class="pins-empty-title">Aucun résultat</div>
      <div class="pins-empty-sub">Aucune épingle ne correspond à la recherche</div>
    </div>

    <!-- Groups -->
    <div v-else class="pins-list">
      <template v-for="group in groupedPins" :key="group.folder || '__ungrouped__'">
        <!-- Folder header (only for named folders) -->
        <div
          v-if="group.folder"
          class="pin-folder-header"
          @click="toggleFolder(group.folder)"
        >
          <q-icon
            :name="isFolderOpen(group.folder) ? 'folder_open' : 'folder'"
            size="14px"
            class="folder-icon"
          />
          <span class="folder-name">{{ group.folder }}</span>
          <span class="folder-count">{{ group.pins.length }}</span>
          <q-icon
            :name="isFolderOpen(group.folder) ? 'expand_less' : 'expand_more'"
            size="14px"
            class="folder-chevron"
          />
        </div>

        <!-- Pin rows (hidden when folder is closed) -->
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
              <q-icon
                :name="pinIcon(pin)"
                size="15px"
                :style="{ color: pinIconColor(pin) }"
              />
            </div>

            <div class="pin-body">
              <div class="pin-name" :class="{ 'pin-name--dimmed': !pin.isVisibleToPlayers }">
                {{ pin.title || '(sans titre)' }}
              </div>
              <div v-if="pin.isPickedUp || pin.triggerOnApproach || !pin.isVisibleToPlayers" class="pin-tags">
                <span v-if="pin.isPickedUp" class="pin-tag pin-tag--pickedup">
                  <q-icon name="mdi-bag-personal" size="9px" />
                  Ramassé{{ pin.pickedUpByCharacterName ? ` par ${pin.pickedUpByCharacterName}` : '' }}
                </span>
                <span v-if="pin.triggerOnApproach" class="pin-tag pin-tag--approach">
                  <q-icon name="sensors" size="9px" />
                  Approche<template v-if="pin.triggerMaxCount"> · {{ pin.triggerMaxCount }}x</template>
                </span>
                <span v-if="!pin.isVisibleToPlayers" class="pin-tag pin-tag--hidden">
                  <q-icon name="visibility_off" size="9px" />
                  Masqué
                </span>
              </div>
            </div>

            <div v-if="isMJ" class="pin-actions">
              <q-btn
                flat round dense size="xs"
                :icon="pin.isVisibleToPlayers ? 'visibility' : 'visibility_off'"
                :style="{ color: pin.isVisibleToPlayers ? '#d18a47' : '#5a4030' }"
                @click.stop="onToggleVisibility(pin)"
              >
                <q-tooltip>{{ pin.isVisibleToPlayers ? 'Masquer aux joueurs' : 'Rendre visible' }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="edit" style="color: #7a6050" @click.stop="onEdit(pin)">
                <q-tooltip>Modifier</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="delete" style="color: #b3261e" @click.stop="onDelete(pin)">
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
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
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import MapPinViewer from './MapPinViewer.vue';
import MapPinEditor from './MapPinEditor.vue';
import dialog from 'src/plugin/dialog';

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
  for (const [folder, pins] of named) {
    result.push({ folder, pins });
  }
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
  if (pin.type === 'PDF') return 'picture_as_pdf';
  if (pin.type === 'Image') return 'image';
  return 'article';
}
function pinIconColor(pin: MapPinDto) {
  if (pin.type === 'PDF') return '#e55b13';
  if (pin.type === 'Image') return '#d18a47';
  return '#c9a227';
}
function pinBarClass(pin: MapPinDto) {
  if (pin.type === 'PDF') return 'bar--pdf';
  if (pin.type === 'Image') return 'bar--image';
  return 'bar--text';
}

// Placement mode
const placingPin = ref(false);
function startPlacingPin() {
  placingPin.value = true;
  emit('startPlacingPin');
}

// Viewer
const viewerOpen = ref(false);
const viewingPin = ref<MapPinDto | null>(null);
function onPinClick(pin: MapPinDto) {
  viewingPin.value = pin;
  viewerOpen.value = true;
}

// Editor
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
  dialog.showDialog(
    'Attention',
    `Supprimer l'épingle "${pin.title || 'sans titre'}" ?`,
    'Confirmer et supprimer',
    async () => { await pinStore.deletePin(pin.id, props.stageId); },
    `Suppression de l'épingle...`,
  );
}
</script>

<style scoped>
.pins-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: #f0e4d2;
}

/* Placement banner */
.placement-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 10px 6px;
  padding: 7px 11px;
  border-radius: 6px;
  background: rgba(229, 91, 19, 0.08);
  border: 1px solid rgba(229, 91, 19, 0.2);
}

.placement-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #e55b13;
  flex-shrink: 0;
  animation: pulse-anim 1.5s ease-in-out infinite;
}

@keyframes pulse-anim {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.75); }
}

.placement-text {
  font-size: 11px;
  color: #e55b13;
  font-weight: 500;
  line-height: 1.3;
}

.banner-slide-enter-active,
.banner-slide-leave-active {
  transition: opacity 200ms ease, transform 200ms ease-out;
}
.banner-slide-enter-from,
.banner-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* Empty state */
.pins-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28px 16px;
  gap: 6px;
}

.pins-empty-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: rgba(201, 162, 39, 0.06);
  border: 1px solid rgba(201, 162, 39, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.pins-empty-icon { color: #c9a227; opacity: 0.35; }
.pins-empty-title { font-size: 13px; font-weight: 600; color: #ffffff; }
.pins-empty-sub { font-size: 11px; color: #ffffff; text-align: center; line-height: 1.4; }

/* List */
.pins-list {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

/* Folder header */
.pin-folder-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  cursor: pointer;
  background: rgba(201, 162, 39, 0.04);
  border-bottom: 1px solid rgba(201, 162, 39, 0.1);
  transition: background 150ms ease;
  user-select: none;
}

.pin-folder-header:hover { background: rgba(201, 162, 39, 0.08); }

.folder-icon { color: #c9a227; opacity: 0.8; flex-shrink: 0; }
.folder-name { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: #c9a227; flex: 1; }
.folder-count {
  font-size: 10px; font-weight: 700;
  background: rgba(201, 162, 39, 0.12);
  border: 1px solid rgba(201, 162, 39, 0.2);
  color: #c9a227;
  padding: 0 5px;
  border-radius: 8px;
  min-width: 18px;
  text-align: center;
}
.folder-chevron { color: #7a6050; flex-shrink: 0; }

/* Pin row */
.pin-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 0;
  cursor: pointer;
  border-bottom: 1px solid rgba(229, 91, 19, 0.08);
  transition: background 150ms ease;
  min-height: 44px;
}

.pin-row--indented { padding-left: 8px; }

.pin-row:hover { background: rgba(229, 91, 19, 0.05); }
.pin-row:hover .pin-actions { opacity: 1; }

.pin-accent-bar {
  width: 3px;
  align-self: stretch;
  border-radius: 0 2px 2px 0;
  flex-shrink: 0;
  min-height: 28px;
}

.bar--image { background: #d18a47; }
.bar--text  { background: #c9a227; }
.bar--pdf   { background: #e55b13; }

.pin-icon-wrap {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(229, 91, 19, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.pin-body { flex: 1; min-width: 0; }

.pin-name {
  font-size: 13px;
  font-weight: 500;
  color: #f0e4d2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.pin-name--dimmed { color: #f0e4d2; }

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
  font-size: 9px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.pin-tag--approach {
  background: rgba(201, 162, 39, 0.1);
  color: #c9a227;
  border: 1px solid rgba(201, 162, 39, 0.2);
}

.pin-tag--hidden {
  background: rgba(120, 100, 80, 0.15);
  color: #9a8878;
  border: 1px solid rgba(120, 100, 80, 0.25);
}

.pin-tag--pickedup {
  background: rgba(201, 162, 39, 0.1);
  color: #c9a227;
  border: 1px solid rgba(201, 162, 39, 0.25);
}

.pin-actions {
  display: flex;
  gap: 1px;
  opacity: 0;
  transition: opacity 150ms ease;
  flex-shrink: 0;
}

.pin-actions :deep(.q-btn--flat) {
  background: transparent !important;
  border-radius: 6px !important;
}

.pin-actions :deep(.q-btn--flat:hover .q-focus-helper) {
  background: rgba(229, 91, 19, 0.1) !important;
  opacity: 1 !important;
}
</style>
