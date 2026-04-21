<template>
  <div>
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <q-input
          v-model="search"
          dense
          standout="bg-secondary"
          placeholder="Rechercher une scène"
          clearable
          class="col"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-btn dense no-caps color="primary" icon="add" @click="onCreateMap">
          <q-tooltip>Nouvelle carte</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <q-separator />

    <q-card-section class="no-padding">
      <q-list separator>
        <q-expansion-item
          v-for="m in filteredMaps"
          :key="m.id"
          :default-opened="m.id === mapStore.currentMapId"
          expand-separator
          dense
        >
          <template #header>
            <q-item-section avatar>
              <q-avatar square size="32px">
                <q-img
                  v-if="m.stages?.[0]?.mediaFileId"
                  :src="`${apiBase}/media/file/${m.stages[0].mediaFileId}?thumbnail=true`"
                  ratio="1"
                />
                <q-icon v-else name="map" color="grey-5" />
              </q-avatar>
            </q-item-section>
            <q-item-section>
              <div class="text-body2">{{ m.name }}</div>
              <div class="text-caption text-grey-6">{{ m.stages?.length ?? 0 }} étage(s)</div>
            </q-item-section>
            <q-item-section side>
              <q-badge v-if="m.id === mapStore.currentMapId" color="accent" outline>Actif</q-badge>
            </q-item-section>
            <q-btn flat round dense size="xs" icon="more_vert" @click.stop>
              <q-menu>
                <q-list dense>
                  <q-item clickable v-close-popup @click="onAddStage(m.id)">
                    <q-item-section avatar><q-icon name="add" size="xs" /></q-item-section>
                    <q-item-section>Ajouter un étage</q-item-section>
                  </q-item>
                  <q-item clickable v-close-popup @click="onConfigureMap(m)">
                    <q-item-section avatar><q-icon name="settings" size="xs" /></q-item-section>
                    <q-item-section>Configurer</q-item-section>
                  </q-item>
                  <q-item class="text-negative" clickable v-close-popup @click="onDeleteMap(m)">
                    <q-item-section avatar><q-icon name="delete" size="xs" color="negative" /></q-item-section>
                    <q-item-section>Supprimer</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-btn>
          </template>

          <!-- Stages -->
          <q-list dense class="q-pl-md">
            <q-item
              v-for="s in sortedStages(m)"
              :key="s.id"
              clickable
              v-ripple
              :active="m.id === mapStore.currentMapId && s.level === mapStore.currentStageLevel"
              active-class="text-accent"
              @click="activateStage(m.id, s.level ?? 0)"
            >
              <q-item-section avatar>
                <q-icon name="layers" size="xs" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ s.name }}</q-item-label>
                <q-item-label caption>Niv. {{ s.level }} — {{ s.width }}×{{ s.height }}px</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge
                  v-if="m.id === mapStore.currentMapId && s.level === mapStore.currentStageLevel"
                  color="accent"
                  rounded
                >
                  Actif
                </q-badge>
              </q-item-section>
            </q-item>

            <q-item v-if="!m.stages?.length">
              <q-item-section class="text-caption text-grey-6">Aucun étage</q-item-section>
            </q-item>

            <q-item clickable class="text-grey-5" @click="onAddStage(m.id)">
              <q-item-section avatar><q-icon name="add" size="xs" /></q-item-section>
              <q-item-section><q-item-label class="text-caption">Ajouter un étage</q-item-label></q-item-section>
            </q-item>
          </q-list>
        </q-expansion-item>

        <q-item v-if="filteredMaps.length === 0">
          <q-item-section class="text-caption text-grey-6 text-center q-py-md">
            Aucune carte. Créez-en une.
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

    <!-- Notes MJ pour la scène active -->
    <template v-if="mapStore.currentStage">
      <q-separator />
      <q-card-section class="q-pb-xs">
        <div class="text-caption text-grey-5 q-mb-xs">
          <q-icon name="lock" size="12px" class="q-mr-xs" />Notes MJ — {{ mapStore.currentStage.name }}
        </div>
        <q-input
          v-model="noteContent"
          type="textarea"
          dense
          outlined
          rows="5"
          placeholder="Notes privées pour cette scène..."
          @update:model-value="onNoteChange"
        />
        <div class="text-right q-mt-xs">
          <span v-if="noteSaving" class="text-caption text-grey-5">Sauvegarde...</span>
          <span v-else-if="noteContent" class="text-caption text-grey-6">Auto-sauvegardé</span>
        </div>
      </q-card-section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { MjNoteStore } from 'src/stores/mjNote';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MapForm from '../form/map/MapForm.vue';
import MapStageForm from '../form/map/MapStageForm.vue';
import MapConfigDialog from '../map/MapConfigDialog.vue';
import dialog from 'src/plugin/dialog';
import { api } from 'src/boot/axios';

const campaign = CampaignStore();
const mapStore = MapStore();
const mjNoteStore = MjNoteStore();
const search = ref('');
const apiBase = api.defaults.baseURL;

// Notes MJ
const noteContent = ref('');
const noteSaving = ref(false);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => mapStore.currentStage?.id,
  async (stageId) => {
    if (!stageId) { noteContent.value = ''; return; }
    await mjNoteStore.fetch(stageId);
    noteContent.value = mjNoteStore.getNote(stageId);
  },
  { immediate: true },
);

function onNoteChange() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout( () => {
    const stageId = mapStore.currentStage?.id;
    if (!stageId) return;
    noteSaving.value = true;
    void mjNoteStore.upsert(stageId, noteContent.value);
    noteSaving.value = false;
  }, 1500);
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

function onDeleteMap(m: MapDto) {
  dialog.showDialog(
    'Attention',
    `Supprimer la carte '${m.name}' et tous ses étages ?`,
    'Confirmer et supprimer',
    async () => {
      if (campaign.currentCampaignId) await mapStore.deleteMap(m.id, campaign.currentCampaignId);
    },
    `Suppression de ${m.name}...`,
  );
}
</script>
