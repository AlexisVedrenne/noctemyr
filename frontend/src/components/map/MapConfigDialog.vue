<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="map-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-map-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('map.config.title') }}</div>
          <div class="header-subtitle">{{ map?.name }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" @click="onDialogCancel" :disable="loading" />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="general" icon="mdi-tune-variant" :label="$t('map.config.tabGeneral')" />
          <q-tab name="stages" icon="mdi-map-outline" :label="$t('map.config.tabStages')" />
        </q-tabs>
      </div>

      <div class="panels-wrapper">
        <q-tab-panels v-model="tab" animated>
          <!-- Général -->
          <q-tab-panel name="general">
            <div class="panel-content">
              <div class="form-section">
                <div class="field-label">{{ $t('map.config.nameLabel') }}</div>
                <div class="field-hint">{{ $t('map.config.nameHint') }}</div>
                <q-input
                  v-model="form.name"
                  outlined dense dark color="primary"
                  class="dialog-input q-mt-xs"
                  :rules="[(val) => !!val || $t('map.form.nameRequired')]"
                >
                  <template #prepend>
                    <q-icon name="mdi-movie-open-outline" color="primary" size="18px" />
                  </template>
                </q-input>
              </div>

              <div class="form-section">
                <div class="field-label">{{ $t('map.form.descriptionInput') }}</div>
                <div class="field-hint">{{ $t('map.config.descriptionHint') }}</div>
                <q-input
                  v-model="form.description"
                  type="textarea"
                  outlined dark color="primary"
                  autogrow
                  class="dialog-input q-mt-xs"
                >
                  <template #prepend>
                    <q-icon name="mdi-text-box-outline" color="primary" size="18px" />
                  </template>
                </q-input>
              </div>

              <div class="form-section">
                <div class="field-label">{{ $t('map.config.gridSizeLabel') }}</div>
                <div class="field-hint">{{ $t('map.config.gridSizeHint') }}</div>
                <q-input
                  v-model.number="form.gridSize"
                  type="number"
                  outlined dense dark color="primary"
                  class="dialog-input q-mt-xs"
                  :rules="[(val) => !!val || $t('map.form.gridSizeRequired')]"
                >
                  <template #prepend>
                    <q-icon name="mdi-grid" color="primary" size="18px" />
                  </template>
                </q-input>
              </div>

              <div class="form-section">
                <div class="field-label">{{ $t('map.config.showGridLabel') }}</div>
                <div class="field-hint">{{ $t('map.config.showGridHint') }}</div>
                <q-toggle
                  v-model="form.showGrid"
                  :label="$t('map.config.showGridToggle')"
                  color="primary"
                  class="q-mt-xs"
                />
              </div>
            </div>
          </q-tab-panel>

          <!-- Cartes -->
          <q-tab-panel name="stages">
            <div class="panel-content">
              <div class="stages-header">
                <div>
                  <div class="field-label">{{ $t('map.config.stagesLabel') }}</div>
                  <div class="field-hint">{{ $t('map.config.stagesHint') }}</div>
                </div>
                <q-btn
                  :label="$t('map.config.add')"
                  icon="mdi-plus"
                  no-caps dense size="sm"
                  class="btn-add-stage"
                  @click="openFormMapStage"
                />
              </div>

              <q-list v-if="form.stages.length" bordered class="stages-list">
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
                />
              </q-list>

              <div v-else class="empty-state">
                <q-icon name="mdi-map-outline" size="32px" class="empty-icon" />
                <div>{{ $t('map.config.emptyStages') }}</div>
              </div>
            </div>
          </q-tab-panel>
        </q-tab-panels>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="loading" @click="onDialogCancel">{{ $t('map.config.close') }}</button>
        <q-btn
          :label="$t('map.config.save')"
          icon="mdi-content-save-outline"
          no-caps
          class="btn-submit"
          :loading="loading"
          @click="submit"
        />
      </div>
    </div>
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
  showGrid: true,
  stages: [] as StageForm[],
  campaignId: '' as string | null,
});

onMounted(() => {
  const m = props.map;
  form.value.id = m.id;
  form.value.name = m.name ?? '';
  form.value.description = m.description || '';
  form.value.gridSize = m.gridSize ?? 64;
  form.value.showGrid = (m as unknown as { showGrid?: boolean }).showGrid ?? true;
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
  form.value.name = m.name ?? '';
  form.value.description = m.description || '';
  form.value.gridSize = m.gridSize ?? form.value.gridSize;
  form.value.showGrid = (m as unknown as { showGrid?: boolean }).showGrid ?? true;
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
      showGrid: form.value.showGrid,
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

<style scoped lang="scss">
.map-config-dialog {
  width: 640px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}

.header-info {
  flex: 1;
}

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
}

.dialog-tabs {
  padding: 0 16px;
  background: rgba(99, 102, 241, 0.04);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;

  :deep(.q-tabs__indicator) {
    background: #6366F1;
    height: 2px;
  }
  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 38px;
    padding: 0 16px;
  }
  :deep(.q-tab--active) {
    color: #A78BFA;
  }
  :deep(.q-tab:not(.q-tab--active):hover) {
    color: rgba(165, 180, 252, 0.80);
  }
  :deep(.q-tab__icon) {
    font-size: 16px;
  }
}

.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  :deep(.q-tab-panels) {
    background: transparent;
  }
  :deep(.q-tab-panel) {
    padding: 0;
    background: transparent;
  }
}

.panel-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.field-hint {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
  line-height: 1.4;
}

.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }
  :deep(.q-field--outlined .q-field__control:before) {
    border-color: rgba(167, 139, 250, 0.20);
    border-radius: 8px;
  }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}

.stages-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.btn-add-stage {
  background: rgba(99, 102, 241, 0.15) !important;
  border: 1px solid rgba(167, 139, 250, 0.25) !important;
  color: #A78BFA !important;
  border-radius: 8px !important;
  flex-shrink: 0;

  &:hover {
    background: rgba(99, 102, 241, 0.25) !important;
    border-color: rgba(167, 139, 250, 0.45) !important;
  }
}

.stages-list {
  border-radius: 10px;
  border-color: rgba(167, 139, 250, 0.15);
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);

  :deep(.q-item) { color: #EEF2FF; }
  :deep(.q-separator) { background: rgba(167, 139, 250, 0.10); }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 16px;
  color: rgba(165, 180, 252, 0.35);
  font-size: 13px;
  font-style: italic;
  font-family: 'Inter', sans-serif;

  .empty-icon { opacity: 0.3; }
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}
</style>
