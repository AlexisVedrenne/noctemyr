<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow stage-form" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('map.stageForm.title')"
        :subtitle="mapName"
        icon="mdi-layers-plus"
        :title-id="titleId"
        @close="onDialogCancel"
      />

      <q-form class="seuil-dialog-form" @submit="submitForm">
        <div class="seuil-dialog-body">
          <div class="sf-row">
            <q-input
              v-model="form.name"
              :label="t('map.stageForm.nameInput')"
              outlined dense
              maxlength="100"
              autofocus
              class="sf-grow"
              :rules="[(val) => !!val?.trim() || t('map.stageForm.nameRequired')]"
            >
              <template #prepend><q-icon name="mdi-map-marker-radius-outline" size="18px" /></template>
            </q-input>
            <q-input
              v-model.number="form.level"
              type="number"
              :label="t('map.stageForm.levelInput')"
              outlined dense
              class="sf-level"
              :rules="[(val) => levelRule(val, takenLevels, t)]"
            >
              <template #prepend><q-icon name="mdi-stairs-up" size="18px" /></template>
            </q-input>
          </div>
          <p class="seuil-dialog-hint">{{ t('map.stageForm.levelHint') }}</p>

          <!-- Background image: the level takes its size -->
          <button type="button" class="sf-drop" @click="pickerOpen = true">
            <img v-if="form.mediaFileId" :src="mediaUrl(form.mediaFileId, true)" alt="" class="sf-preview" />
            <template v-else>
              <q-icon name="mdi-image-plus" size="28px" />
              <span class="sf-drop-label">{{ t('map.stageForm.chooseImage') }}</span>
            </template>
          </button>
          <div v-if="form.mediaFileId" class="sf-image-row">
            <span class="seuil-dialog-hint">{{ t('map.form.imageSize', { w: form.width, h: form.height }) }}</span>
            <q-btn flat dense no-caps icon="mdi-close" :label="t('map.stageForm.removeImage')" class="sf-remove" @click="form.mediaFileId = null" />
          </div>

          <!-- Size without image -->
          <template v-else>
            <div class="sf-row">
              <q-input
                v-model.number="form.width"
                type="number"
                :label="t('map.stageForm.widthInput')"
                outlined dense
                class="sf-grow"
                :rules="[(val) => stageSideRule(val, t, true)]"
              >
                <template #prepend><q-icon name="mdi-arrow-expand-horizontal" size="18px" /></template>
              </q-input>
              <q-input
                v-model.number="form.height"
                type="number"
                :label="t('map.stageForm.heightInput')"
                outlined dense
                class="sf-grow"
                :rules="[(val) => stageSideRule(val, t, true)]"
              >
                <template #prepend><q-icon name="mdi-arrow-expand-vertical" size="18px" /></template>
              </q-input>
            </div>
            <p class="seuil-dialog-hint">{{ t('map.stageForm.sizeNote') }}</p>
          </template>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="loading" @click="onDialogCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" icon="mdi-layers-plus" :label="t('map.stageForm.submitBtn')" :loading="loading" />
        </div>
      </q-form>
    </div>

    <MediaPickerDialog
      v-model="pickerOpen"
      :folders="folders"
      :creat-folder="creatingFolder"
      @refresh="refresh"
      @select="selectFile"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import { MediaStore } from 'src/stores/media';
import { mediaUrl } from 'src/utils/mediaUrl';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { levelRule, stageSideRule } from 'src/components/map/mapRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';

defineEmits([...useDialogPluginComponent.emits]);
const props = defineProps<{ idMap: string }>();

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const titleId = `stage-form-${Math.random().toString(36).slice(2, 8)}`;
const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const loading = ref(false);
const error = ref('');
const pickerOpen = ref(false);

// Escape closes the form, or only the media picker when it is open on top.
useEscapeToCancel(() => { if (!loading.value) onDialogCancel(); }, () => pickerOpen.value);

const mapName = computed(() => mapStore.maps.find((m) => m.id === props.idMap)?.name ?? null);
// Levels already used on this map: a level number must be unique (the server checks it too).
const takenLevels = computed(() =>
  (mapStore.maps.find((m) => m.id === props.idMap)?.stages ?? []).map((s) => s.level ?? 0),
);

const folders = ref<MediaFolder[]>([]);
const creatingFolder = ref<CreatingFolder>({ entityId: props.idMap, entityType: 'Map', name: null, parentId: null });

onMounted(refresh);

async function refresh() {
  folders.value = await mediaStore.fetchAllFolder('Map', props.idMap);
}

const form = ref({
  name: '',
  width: 0,
  height: 0,
  // Next floor up by default
  level: takenLevels.value.length ? Math.max(...takenLevels.value) + 1 : 0,
  mediaFileId: null as string | null,
});

function selectFile(mediaFileId: string) {
  form.value.mediaFileId = mediaFileId;
  const img = new Image();
  img.onload = () => {
    form.value.width = img.naturalWidth;
    form.value.height = img.naturalHeight;
  };
  img.src = mediaUrl(mediaFileId);
}

async function submitForm() {
  error.value = '';
  try {
    loading.value = true;
    const payload = {
      name: form.value.name.trim(),
      width: Number(form.value.width) || 0,
      height: Number(form.value.height) || 0,
      level: Number(form.value.level) || 0,
      mediaFileId: form.value.mediaFileId,
    } as unknown as MapStageDto;
    await mapStore.CreateMapStage(payload, props.idMap, campaignStore.currentCampaignId as string);
    onDialogOK();
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.sf-row { display: flex; gap: 8px; align-items: flex-start; }
.sf-grow { flex: 1; min-width: 0; }
.sf-level { width: 120px; flex-shrink: 0; }
.seuil-dialog-body > .seuil-dialog-hint { margin-top: -10px; }
.sf-drop {
  width: 100%;
  aspect-ratio: 16 / 9;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0;
  overflow: hidden;
  border: 1px dashed var(--sd-gold-line);
  border-radius: 8px;
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-gold);
  font: inherit;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s;
}
.sf-drop:hover { background: rgba(253, 200, 0, 0.06); border-color: var(--sd-gold); }
.sf-drop:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.sf-drop-label { font-family: var(--sd-display); font-size: 1.05rem; }
.sf-preview { width: 100%; height: 100%; object-fit: cover; }
.sf-image-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: -8px; }
.sf-remove { color: #FCA5A5 !important; font-family: inherit !important; font-size: 0.75rem; }
</style>
