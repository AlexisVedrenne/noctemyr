<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <q-card class="dialog-card q-pa-md">
      <q-card-section class="q-pb-none">
        <div class="text-h6 text-accent">Configurer la scène</div>
        <div class="text-caption text-grey-5">{{ map?.name }}</div>
      </q-card-section>

      <q-card-section class="q-pt-sm">
        <q-tabs
          inline-label
          v-model="tab"
          dense
          align="left"
          active-color="accent"
          indicator-color="accent"
        >
          <q-tab no-caps name="general" icon="tune" label="Général" />
          <q-tab no-caps name="stages" icon="map" label="Cartes" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated>
          <!-- Général -->
          <q-tab-panel name="general" class="q-pa-md column q-gutter-sm">
            <!-- Nom de la scène -->
            <div>
              <div class="text-subtitle2">Nom de la scène</div>
              <div class="text-caption text-grey">
                Nom visible dans la liste des scènes et sur les interfaces de jeu.
              </div>
              <q-input
                v-model="form.name"
                outlined
                dense
                color="accent"
                class="q-mt-sm"
                :rules="[(val) => !!val || 'Nom requis.']"
              >
                <template #prepend>
                  <q-icon name="movie_creation" color="accent" />
                </template>
              </q-input>
            </div>

            <!-- Description -->
            <div>
              <div class="text-subtitle2">Description</div>
              <div class="text-caption text-grey">
                Informations générales sur la scène (ambiance, contexte, remarques...).
              </div>
              <q-input
                v-model="form.description"
                type="textarea"
                outlined
                dense
                color="accent"
                autogrow
                class="q-mt-sm"
                :rules="[(val) => !!val || 'Description requise.']"
              >
                <template #prepend>
                  <q-icon name="article" color="accent" />
                </template>
              </q-input>
            </div>

            <!-- Taille de grille -->
            <div>
              <div class="text-subtitle2">Taille de la grille (px)</div>
              <div class="text-caption text-grey">
                Définit la taille en pixels d’une cellule de la grille. Plus la valeur est élevée,
                plus la grille est large à l’écran.
              </div>
              <q-input
                v-model.number="form.gridSize"
                type="number"
                outlined
                dense
                color="accent"
                class="q-mt-sm"
                :rules="[(val) => !!val || 'Taille requise.']"
              >
                <template #prepend>
                  <q-icon name="grid_on" color="accent" />
                </template>
              </q-input>
            </div>
          </q-tab-panel>

          <!-- Cartes -->
          <q-tab-panel name="stages" class="q-pa-md">
            <div class="text-subtitle2">Cartes associées</div>
            <div class="text-caption text-grey q-mb-md">
              Chaque scène peut contenir plusieurs cartes représentant différents lieux ou états.
            </div>

            <div class="row justify-end q-mb-sm">
              <q-btn
                size="sm"
                label="Ajouter une carte"
                no-caps
                color="secondary"
                @click="openFormMapStage"
              />
            </div>

            <div v-if="form.stages.length" class="column q-gutter-md">
              <q-list bordered separator class="rounded-borders">
                <ItemMapStage
                  :idMap="form.id"
                  v-for="(s, idx) in form.stages"
                  :key="idx"
                  :stage="s"
                  :disableUp="idx === 0"
                  :disableDown="idx === form.stages.length - 1"
                  @move-up="moveStage(idx, -1)"
                  @move-down="moveStage(idx, 1)"
                  @deleted="onStageDeleted(idx)"
                  class="bg-dark-2 text-white rounded-borders q-mb-xs"
                />
              </q-list>
            </div>

            <div v-else class="flex flex-center text-grey text-italic q-pa-md">
              Aucune carte enregistrée.
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          flat
          label="Fermer"
          color="grey-6"
          @click="onDialogCancel"
          no-caps
          :disable="loading"
        />
        <q-btn
          label="Enregistrer"
          icon="save"
          color="primary"
          no-caps
          :loading="loading"
          @click="submit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import ItemMapStage from './ItemMapStage.vue';
import { useDialogPluginComponent } from 'quasar';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import type { StageLite } from './types';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import dialog from 'src/plugin/dialog';
import MapStageForm from '../form/map/MapStageForm.vue';

const props = defineProps<{ map: MapDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();

const tab = ref<'general' | 'stages'>('general');
const loading = ref(false);

type StageForm = StageLite;
const form = ref({
  id: '',
  name: '',
  description: '',
  gridSize: 64,
  stages: [] as StageForm[],
  campaignId: '' as string | null,
});

onMounted(() => {
  const m = props.map;
  form.value.id = m.id;
  form.value.name = m.name;
  form.value.description = m.description || '';
  form.value.gridSize = m.gridSize ?? 64;
  form.value.stages = (m.stages || []).map(
    (s) =>
      ({
        id: s.id,
        name: s.name,
        width: s.width,
        height: s.height,
        level: s.level,
        mediaFileId: s.mediaFileId,
        // Extended config forwarded to the stage dialog
        globalLightEnabled: s.globalLightEnabled,
        globalLightIntensity: s.globalLightIntensity,
        globalLightColor: s.globalLightColor,
        globalLightAngle: s.globalLightAngle,
        ambientColor: s.ambientColor,
        ambientBrightness: s.ambientBrightness,
        ambientSaturation: s.ambientSaturation,
        ambientVolume: s.ambientVolume,
        // Fog of War
        fogEnabled: s.fogEnabled,
        fogExplorationEnabled: s.fogExplorationEnabled,
        fogUnexploredOpacity: s.fogUnexploredOpacity,
        fogExploredOpacity: s.fogExploredOpacity,
        fogColorHex: s.fogColorHex,
        fogResolution: s.fogResolution,
      }) as StageForm,
  );
  form.value.campaignId = campaignStore.currentCampaignId || null;
});

function syncFromStore() {
  const m = mapStore.maps.find((mm) => mm.id === form.value.id);
  if (!m) return;
  form.value.name = m.name;
  form.value.description = m.description || '';
  form.value.gridSize = m.gridSize ?? form.value.gridSize;
  form.value.stages = (m.stages || []).map(
    (s) =>
      ({
        id: s.id,
        name: s.name,
        width: s.width,
        height: s.height,
        level: s.level,
        mediaFileId: s.mediaFileId,
        // Extended config forwarded to the stage dialog
        globalLightEnabled: s.globalLightEnabled,
        globalLightIntensity: s.globalLightIntensity,
        globalLightColor: s.globalLightColor,
        globalLightAngle: s.globalLightAngle,
        ambientColor: s.ambientColor,
        ambientBrightness: s.ambientBrightness,
        ambientSaturation: s.ambientSaturation,
        ambientVolume: s.ambientVolume,
        // Fog of War
        fogEnabled: s.fogEnabled,
        fogExplorationEnabled: s.fogExplorationEnabled,
        fogUnexploredOpacity: s.fogUnexploredOpacity,
        fogExploredOpacity: s.fogExploredOpacity,
        fogColorHex: s.fogColorHex,
        fogResolution: s.fogResolution,
      }) as StageForm,
  );
}

watch(
  () => mapStore.maps,
  () => {
    syncFromStore();
  },
  { deep: true },
);

function moveStage(index: number, delta: number) {
  const newIndex = index + delta;
  if (newIndex < 0 || newIndex >= form.value.stages.length) return;
  const arr = form.value.stages;
  const [item] = arr.splice(index, 1);
  if (item) arr.splice(newIndex, 0, item);
  arr.forEach((s, i) => (s.level = i));
}

function onStageDeleted(index: number) {
  const arr = form.value.stages;
  arr.splice(index, 1);
  arr.forEach((s, i) => (s.level = i));
  // Resync from store to ensure dialog reflects latest backend state
  syncFromStore();
}

function openFormMapStage() {
  dialog.showDialogComponent(
    MapStageForm,
    async () => {
      if (campaignStore.currentCampaignId) {
        await mapStore.fetchAll(campaignStore.currentCampaignId);
        syncFromStore();
      }
    },
    { idMap: props.map.id },
  );
}

async function submit() {
  try {
    loading.value = true;
    const payload: MapDto = {
      id: form.value.id,
      name: form.value.name,
      description: form.value.description,
      gridSize: form.value.gridSize,
      stages: form.value.stages.map((s) => ({
        id: s.id,
        name: s.name,
        width: s.width,
        height: s.height,
        level: s.level,
        mediaFileId: s.mediaFileId,
        // Include extended stage config in payload
        globalLightEnabled: s.globalLightEnabled,
        globalLightIntensity: s.globalLightIntensity,
        globalLightColor: s.globalLightColor,
        globalLightAngle: s.globalLightAngle,
        ambientColor: s.ambientColor,
        ambientBrightness: s.ambientBrightness,
        ambientSaturation: s.ambientSaturation,
        ambientVolume: s.ambientVolume,
        // Fog of War
        fogEnabled: s.fogEnabled,
        fogExplorationEnabled: s.fogExplorationEnabled,
        fogUnexploredOpacity: s.fogUnexploredOpacity,
        fogExploredOpacity: s.fogExploredOpacity,
        fogColorHex: s.fogColorHex,
        fogResolution: s.fogResolution,
      })) as MapStageDto[],
      campaign: { id: campaignStore.currentCampaignId },
    } as unknown as MapDto;
    if (campaignStore.currentCampaignId) {
      await mapStore.saveConfig(payload, campaignStore.currentCampaignId);
    } else {
      await mapStore.saveConfig(payload, form.value.campaignId || '');
    }
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.dialog-card {
  width: 720px;
  max-width: 95vw;
  background: rgba(25, 25, 45, 0.95);
  border: 1px solid rgba(139, 92, 246, 0.25);
  border-radius: 12px;
  backdrop-filter: blur(8px);
  color: white;
}
</style>
