<template>
  <div>
    <!-- Header -->
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <div class="col text-subtitle2 text-grey-3">Épingles</div>
        <q-btn
          v-if="isMJ"
          dense no-caps color="primary" icon="add"
          @click="startPlacingPin"
        >
          <q-tooltip>Placer une épingle sur la carte</q-tooltip>
        </q-btn>
      </div>
      <div v-if="placingPin" class="text-caption text-amber q-mt-xs">
        Cliquez sur la carte pour placer l'épingle
      </div>
    </q-card-section>

    <q-separator />

    <!-- Liste -->
    <q-card-section class="no-padding">
      <q-list separator>
        <q-item
          v-for="pin in pins"
          :key="pin.id"
          clickable
          v-ripple
          @click="onPinClick(pin)"
        >
          <q-item-section avatar>
            <q-icon
              :name="pin.type === 'Image' ? 'image' : 'description'"
              :color="pin.isVisibleToPlayers ? 'light-blue-3' : 'grey-6'"
              size="18px"
            />
          </q-item-section>

          <q-item-section>
            <q-item-label class="text-body2">{{ pin.title || '(sans titre)' }}</q-item-label>
            <q-item-label caption class="text-grey-5">
              <span v-if="pin.triggerOnApproach">
                <q-icon name="sensors" size="10px" /> Approche
                <template v-if="pin.triggerMaxCount"> · {{ pin.triggerMaxCount }}x</template>
              </span>
              <span v-if="!pin.isVisibleToPlayers" class="text-grey-7 q-ml-sm">
                <q-icon name="visibility_off" size="10px" /> Masqué
              </span>
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <div class="row no-wrap items-center q-gutter-xs">
              <!-- Toggle visibilité (MJ seulement) -->
              <q-btn
                v-if="isMJ"
                flat round dense size="xs"
                :icon="pin.isVisibleToPlayers ? 'visibility' : 'visibility_off'"
                :color="pin.isVisibleToPlayers ? 'light-blue-3' : 'grey-6'"
                @click.stop="onToggleVisibility(pin)"
              >
                <q-tooltip>
                  {{ pin.isVisibleToPlayers ? 'Masquer aux joueurs' : 'Rendre visible' }}
                </q-tooltip>
              </q-btn>

              <!-- Éditer (MJ seulement) -->
              <q-btn
                v-if="isMJ"
                flat round dense size="xs" icon="edit" color="grey-5"
                @click.stop="onEdit(pin)"
              >
                <q-tooltip>Modifier</q-tooltip>
              </q-btn>

              <!-- Supprimer (MJ seulement) -->
              <q-btn
                v-if="isMJ"
                flat round dense size="xs" icon="delete" color="negative"
                @click.stop="onDelete(pin)"
              >
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>

        <q-item v-if="pins.length === 0">
          <q-item-section class="text-caption text-grey-6 text-center q-py-md">
            Aucune épingle sur cette scène.
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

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

const emit = defineEmits<{
  (e: 'startPlacingPin'): void;
}>();

const pinStore = MapPinStore();

const pins = computed(() =>
  props.isMJ
    ? pinStore.getPinsByStage(props.stageId)
    : pinStore.getPinsByStage(props.stageId).filter((p) => p.isVisibleToPlayers),
);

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

function onUpdated() {
  editingPin.value = null;
}

async function onToggleVisibility(pin: MapPinDto) {
  await pinStore.setVisibility(pin.id, props.stageId, !pin.isVisibleToPlayers);
}

function onDelete(pin: MapPinDto) {
  dialog.showDialog(
    'Attention',
    `Supprimer l'épingle "${pin.title || 'sans titre'}" ?`,
    'Confirmer et supprimer',
    async () => {
      await pinStore.deletePin(pin.id, props.stageId);
    },
    `Suppression de l'épingle...`,
  );
}
</script>
