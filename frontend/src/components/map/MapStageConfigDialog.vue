<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--wide stage-config" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="form.name || $t('map.stageConfig.title')"
        :subtitle="subtitle"
        icon="mdi-layers-outline"
        :title-id="titleId"
        @close="() => { if (!loading) onDialogCancel(); }"
      />

      <q-tabs v-model="tab" dense align="left" no-caps class="sc-tabs">
        <q-tab name="general" icon="mdi-tune-variant" :label="$t('map.stageConfig.tabGeneral')" />
        <q-tab name="lights" icon="mdi-weather-sunny" :label="$t('map.stageConfig.tabLights')" />
        <q-tab name="ambiance" icon="mdi-palette-outline" :label="$t('map.stageConfig.tabAmbiance')" />
        <q-tab name="fog" icon="mdi-weather-fog" :label="$t('map.stageConfig.tabFog')" />
        <q-tab name="weather" icon="mdi-weather-lightning-rainy" :label="$t('map.stageConfig.tabWeather')" />
      </q-tabs>

      <div class="seuil-dialog-body sc-body">
        <q-tab-panels v-model="tab" animated class="sc-panels">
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

      <div v-if="error" class="dialog-error sc-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="16px" />
        <span>{{ error }}</span>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('map.stageConfig.cancel')" :disable="loading" @click="onDialogCancel" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" icon="mdi-content-save-outline" :label="$t('map.stageConfig.save')" :loading="loading" @click="submit" />
      </div>
    </div>

    <MediaPickerDialog
      v-model="openImagePicker"
      :current-id="form.mediaFileId"
      :folders="folders"
      :creat-folder="creatingFolder"
      @refresh="refresh"
      @select="selectImage"
    />

    <MediaPickerDialog
      v-model="openAudioPicker"
      :current-id="form.ambientAudioFileId"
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
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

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
const titleId = `stage-config-${Math.random().toString(36).slice(2, 8)}`;
const loading = ref(false);
const error = ref('');
// Numbers used by the map's other levels (a level number must be unique).
const subtitle = computed(() => [ownerMap?.name, $t('game.scene.level', { n: form.value.level })].filter(Boolean).join(' · '));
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

<style scoped>
.stage-config { height: min(760px, calc(100vh - 48px)); }
.sc-tabs { padding: 0 12px; flex-shrink: 0; }
.sc-body { padding: 0; }
.sc-panels { background: transparent; }
.sc-panels :deep(.q-tab-panel) { padding: 0; }
.sc-error { margin: 0 24px 12px; }
</style>
