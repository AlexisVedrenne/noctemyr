<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="stage-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-layers-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('map.stageConfig.title') }}</div>
          <div class="header-subtitle">{{ form.name }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" :aria-label="$t('common.close')" @click="onDialogCancel" :disable="loading" />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="general" icon="mdi-tune-variant" :label="$t('map.stageConfig.tabGeneral')" />
          <q-tab name="lights" icon="mdi-weather-sunny" :label="$t('map.stageConfig.tabLights')" />
          <q-tab name="ambiance" icon="mdi-palette-outline" :label="$t('map.stageConfig.tabAmbiance')" />
          <q-tab name="fog" icon="mdi-weather-fog" :label="$t('map.stageConfig.tabFog')" />
          <q-tab name="weather" icon="mdi-weather-lightning-rainy" :label="$t('map.stageConfig.tabWeather')" />
        </q-tabs>
      </div>

      <div class="panels-wrapper">
        <q-tab-panels v-model="tab" animated>
          <q-tab-panel name="general">
            <StageGeneralTab v-model:form="form" :takenLevels="takenLevels" @pick-image="openImagePicker = true" />
          </q-tab-panel>
          <q-tab-panel name="lights">
            <StageLightsTab v-model:form="form" />
          </q-tab-panel>
          <q-tab-panel name="ambiance">
            <StageAmbianceTab v-model:form="form" @pick-audio="openAudioPicker = true" />
          </q-tab-panel>
          <q-tab-panel name="fog">
            <StageFogTab v-model:form="form" />
          </q-tab-panel>
          <q-tab-panel name="weather">
            <StageWeatherTab v-model:form="form" />
          </q-tab-panel>
        </q-tab-panels>
      </div>

      <div v-if="error" class="dialog-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="16px" />
        <span>{{ error }}</span>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="loading" @click="onDialogCancel">{{ $t('map.stageConfig.cancel') }}</button>
        <q-btn :label="$t('map.stageConfig.save')" icon="mdi-content-save-outline" no-caps class="btn-submit" :loading="loading" @click="submit" />
      </div>
    </div>

    <MediaPickerDialog
      v-model="openImagePicker"
      :folders="folders"
      :creat-folder="creatingFolder"
      @refresh="refresh"
      @select="selectImage"
    />

    <MediaPickerDialog
      v-model="openAudioPicker"
      :folders="folders"
      :creat-folder="creatingFolder"
      accept="audio/*"
      @refresh="refresh"
      @select="(id) => { form.ambientAudioFileId = id; }"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import { mediaUrl } from 'src/utils/mediaUrl';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';
import { formFromStage, payloadFromForm, type StageConfigTab } from './stage-config/stageConfigForm';
import StageGeneralTab from './stage-config/StageGeneralTab.vue';
import StageLightsTab from './stage-config/StageLightsTab.vue';
import StageAmbianceTab from './stage-config/StageAmbianceTab.vue';
import StageFogTab from './stage-config/StageFogTab.vue';
import StageWeatherTab from './stage-config/StageWeatherTab.vue';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';

const props = defineProps<{ stage: Partial<MapStageDto>; idMap?: string; initialTab?: string }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const { t: $t } = useI18n();
const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();

const tab = ref<StageConfigTab>((props.initialTab as StageConfigTab) ?? 'general');
// Always start from the complete level held by the store: a partial copy would reset the
// settings this dialog does not show (day / night, spawn point, wind direction).
const ownerMap = mapStore.maps.find((m) => m.stages?.some((s) => s.id === props.stage?.id));
const baseStage: Partial<MapStageDto> = ownerMap?.stages?.find((s) => s.id === props.stage?.id) ?? props.stage ?? {};
const form = ref(formFromStage(baseStage));
const loading = ref(false);
const error = ref('');
// Numbers used by the map's other levels (a level number must be unique).
const takenLevels = computed(() =>
  (ownerMap?.stages ?? []).filter((s) => s.id !== baseStage.id).map((s) => s.level ?? 0),
);

// ── Media pickers (image of the map, ambience audio file) ──
const openImagePicker = ref(false);
const openAudioPicker = ref(false);
const folders = ref<MediaFolder[]>([]);
const creatingFolder = ref<CreatingFolder>({
  entityId: props.idMap || ownerMap?.id || '',
  entityType: 'Map',
  name: null,
  parentId: null,
});

onMounted(refresh);

async function refresh() {
  const mapId = props.idMap || ownerMap?.id;
  if (mapId) folders.value = await mediaStore.fetchAllFolder('Map', mapId);
}

/** New background image: the stage takes the image size. */
function selectImage(mediaFileId: string) {
  form.value.mediaFileId = mediaFileId;
  const img = new Image();
  img.onload = () => {
    form.value.width = img.naturalWidth;
    form.value.height = img.naturalHeight;
  };
  img.src = mediaUrl(mediaFileId);
}

// Escape closes the dialog, or only a media picker open on top of it.
useEscapeToCancel(() => { if (!loading.value) onDialogCancel(); }, () => openImagePicker.value || openAudioPicker.value);

async function submit() {
  error.value = '';
  try {
    loading.value = true;
    await mapStore.saveStageConfig(payloadFromForm(baseStage, form.value), campaignStore.currentCampaignId as string);
    onDialogOK();
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.stage-config-dialog {
  width: 600px;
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
.header-info { flex: 1; }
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

  :deep(.q-tabs__indicator) { background: #6366F1; height: 2px; }
  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 38px;
    padding: 0 12px;
  }
  :deep(.q-tab--active) { color: #A78BFA; }
  :deep(.q-tab:not(.q-tab--active):hover) { color: rgba(165, 180, 252, 0.80); }
  :deep(.q-tab__icon) { font-size: 16px; }
}
.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  :deep(.q-tab-panels) { background: transparent; }
  :deep(.q-tab-panel) { padding: 0; background: transparent; }
}

/* Footer */
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 4px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
  flex-shrink: 0;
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
  &:hover:not([disabled]) { box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important; transform: translateY(-1px); }
}
</style>
