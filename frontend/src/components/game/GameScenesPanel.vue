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
        <q-btn dense no-caps color="primary" icon="add" label="Carte" @click="onCreateMap">
          <q-tooltip>Nouvelle carte</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <!-- Temps & Ambiance (scène active uniquement) -->
    <template v-if="mapStore.currentStage">
      <q-separator />
      <q-card-section class="q-py-sm">
        <div class="row items-center justify-between q-mb-sm">
          <div class="section-label">Cycle jour / nuit</div>
          <q-toggle
            :model-value="mapStore.currentStage.dayNightEnabled ?? false"
            color="amber-6"
            dense
            @update:model-value="onToggleDayNight"
          />
        </div>

        <template v-if="mapStore.currentStage.dayNightEnabled">
          <div class="row items-center q-gutter-xs q-mb-xs">
            <q-icon :name="timeIcon" size="18px" color="amber-6" />
            <span class="time-label">{{ formatTime(localTime) }}</span>
          </div>

          <q-slider
            :model-value="localTime"
            :min="0"
            :max="24"
            :step="0.25"
            dark
            color="amber-6"
            class="q-mb-sm"
            @update:model-value="onSliderChange"
          />

          <div class="row justify-center q-gutter-xs">
            <q-btn dense flat no-caps size="sm" color="grey-5" label="−1h"  @click="adjustTime(-1)" />
            <q-btn dense flat no-caps size="sm" color="grey-5" label="−15m" @click="adjustTime(-0.25)" />
            <q-btn dense flat no-caps size="sm" color="grey-5" label="+15m" @click="adjustTime(0.25)" />
            <q-btn dense flat no-caps size="sm" color="grey-5" label="+1h"  @click="adjustTime(1)" />
          </div>
        </template>
      </q-card-section>
    </template>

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
              <q-badge v-if="m.stages?.some((s) => s.id === mapStore.activatedStageId)" color="accent" outline>Actif</q-badge>
            </q-item-section>
            <!-- Actions inline sur hover -->
            <div class="map-actions row no-wrap q-gutter-xs">
              <q-btn flat round dense size="xs" icon="add" @click.stop="onAddStage(m.id)">
                <q-tooltip>Ajouter un étage</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="settings" @click.stop="onConfigureMap(m)">
                <q-tooltip>Configurer</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="delete" color="negative" @click.stop="onDeleteMap(m)">
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </div>
          </template>

          <!-- Stages -->
          <q-list dense class="q-pl-md">
            <q-item
              v-for="s in sortedStages(m)"
              :key="s.id"
              clickable
              v-ripple
              :active="m.id === mapStore.currentMapId && s.level === mapStore.currentStageLevel"
              :class="{ 'stage-activated': s.id === mapStore.activatedStageId }"
              active-class="text-accent"
              class="stage-item"
              @click="activateStage(m.id, s.level ?? 0)"
            >
              <q-item-section avatar>
                <q-icon name="layers" size="xs" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ s.name }}</q-item-label>
                <q-item-label caption>Niv. {{ s.level }} — {{ s.width }}×{{ s.height }}px</q-item-label>
              </q-item-section>
              <q-item-section side class="row no-wrap items-center q-gutter-xs">
                <q-badge v-if="s.id === mapStore.activatedStageId" color="positive" rounded>
                  Joueurs ici
                </q-badge>
                <!-- Actions étage visibles au hover -->
                <div class="stage-actions row no-wrap">
                  <q-btn flat round dense size="xs" icon="mdi-broadcast" color="primary" @click.stop="onActivateStage(s)">
                    <q-tooltip>Activer pour tous les joueurs</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="xs" icon="settings" @click.stop="onConfigureStage(m, s)">
                    <q-tooltip>Configurer l'étage</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="xs" icon="delete" color="negative" @click.stop="onDeleteStage(s)">
                    <q-tooltip>Supprimer l'étage</q-tooltip>
                  </q-btn>
                </div>
              </q-item-section>

              <!-- Menu contextuel clic droit -->
              <q-menu context-menu>
                <q-list dense>
                  <q-item clickable v-close-popup @click="onConfigureStage(m, s)">
                    <q-item-section avatar><q-icon name="settings" size="xs" /></q-item-section>
                    <q-item-section>Configurer</q-item-section>
                  </q-item>
                  <q-separator />
                  <q-item class="text-negative" clickable v-close-popup @click="onDeleteStage(s)">
                    <q-item-section avatar><q-icon name="delete" size="xs" color="negative" /></q-item-section>
                    <q-item-section>Supprimer</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-item>

            <q-item v-if="!m.stages?.length">
              <q-item-section class="text-caption text-grey-6">Aucun étage</q-item-section>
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
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MapForm from '../form/map/MapForm.vue';
import MapStageForm from '../form/map/MapStageForm.vue';
import MapConfigDialog from '../map/MapConfigDialog.vue';
import MapStageConfigDialog from '../map/MapStageConfigDialog.vue';
import dialog from 'src/plugin/dialog';
import { api } from 'src/boot/axios';

const campaign = CampaignStore();
const mapStore = MapStore();
const search = ref('');
const apiBase = api.defaults.baseURL;

// Temps & Ambiance
const localTime = ref(mapStore.currentStage?.timeOfDay ?? 12);
watch(() => mapStore.currentStage?.timeOfDay, (t) => { if (t !== undefined) localTime.value = t; });

const timeIcon = computed(() => {
  const h = localTime.value;
  if (h >= 6 && h < 8) return 'mdi-weather-sunset-up';
  if (h >= 8 && h < 17) return 'wb_sunny';
  if (h >= 17 && h < 20) return 'mdi-weather-sunset-down';
  return 'dark_mode';
});

function formatTime(h: number): string {
  const hours = Math.floor(h) % 24;
  const mins = Math.round((h % 1) * 60);
  return `${String(hours).padStart(2, '0')}h${String(mins).padStart(2, '0')}`;
}

let timeDebounce: ReturnType<typeof setTimeout> | null = null;

function onSliderChange(v: number | null) {
  if (v === null) return;
  localTime.value = v;
  const stageId = mapStore.currentStage?.id;
  if (!stageId) return;
  mapStore.patchStageTimeOfDay(stageId, v);
  if (timeDebounce) clearTimeout(timeDebounce);
  timeDebounce = setTimeout(() => {
    void api.put(`map/stage/${stageId}/time`, { timeOfDay: v });
    timeDebounce = null;
  }, 400);
}

function adjustTime(delta: number) {
  const raw = localTime.value + delta;
  const clamped = Math.max(0, Math.min(24, raw));
  onSliderChange(clamped);
}

async function onToggleDayNight(val: boolean) {
  const stage = mapStore.currentStage;
  if (!stage || !campaign.currentCampaignId) return;
  await mapStore.saveStageConfig({ ...stage, dayNightEnabled: val }, campaign.currentCampaignId);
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

async function onActivateStage(s: MapStageDto) {
  await mapStore.activateStageForAll(s.id);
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

function onConfigureStage(m: MapDto, s: MapStageDto) {
  dialog.showDialogComponent(MapStageConfigDialog, async () => {
    if (campaign.currentCampaignId) await mapStore.fetchAll(campaign.currentCampaignId);
  }, { stage: s, idMap: m.id } as unknown as Record<string, unknown>);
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

function onDeleteStage(s: MapStageDto) {
  dialog.showDialog(
    'Attention',
    `Supprimer l'étage '${s.name}' ?`,
    'Confirmer et supprimer',
    async () => {
      if (campaign.currentCampaignId) await mapStore.deleteStage(s.id, campaign.currentCampaignId);
    },
    `Suppression de ${s.name}...`,
  );
}
</script>

<style scoped>
.section-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}

.time-label {
  font-size: 14px;
  font-weight: 600;
  color: #f5d87a;
  font-variant-numeric: tabular-nums;
}

/* Boutons d'action carte — visibles au hover du header */
.map-actions {
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}
.q-expansion-item:hover .map-actions,
.q-expansion-item--focused .map-actions {
  opacity: 1;
  pointer-events: auto;
}

.stage-activated {
  background: rgba(125, 166, 63, 0.08) !important;
}

/* Boutons d'action étage — visibles au hover de l'item */
.stage-actions {
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}
.stage-item:hover .stage-actions {
  opacity: 1;
  pointer-events: auto;
}
</style>
