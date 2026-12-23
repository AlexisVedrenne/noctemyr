<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow map-form" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="createdId ? t('map.form.imageTitle') : t('map.form.title')"
        :subtitle="createdId ? form.name.trim() : null"
        :icon="createdId ? 'mdi-image-outline' : 'mdi-map-plus'"
        :title-id="titleId"
        @close="close"
      />

      <!-- Step 1: the map -->
      <q-form v-if="!createdId" class="seuil-dialog-form" @submit="submitForm">
        <div class="seuil-dialog-body">
          <q-input
            v-model="form.name"
            :label="t('map.form.nameInput')"
            outlined dense
            maxlength="100"
            autofocus
            :rules="[(val) => !!val?.trim() || t('map.form.nameRequired')]"
          >
            <template #prepend><q-icon name="mdi-map-outline" size="18px" /></template>
          </q-input>

          <q-input
            v-model="form.description"
            :label="t('map.form.descriptionInput')"
            type="textarea"
            outlined
            autogrow
          >
            <template #prepend><q-icon name="mdi-text-box-outline" size="18px" /></template>
          </q-input>

          <q-input
            v-model.number="form.gridSize"
            :label="t('map.form.gridSizeInput')"
            type="number"
            outlined dense
            :hint="t('map.form.gridSizeHint')"
            :rules="[(val) => gridSizeRule(val, t)]"
          >
            <template #prepend><q-icon name="mdi-grid" size="18px" /></template>
          </q-input>

          <p class="seuil-dialog-hint">{{ t('map.form.levelNote') }}</p>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="loading" @click="onDialogCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" icon="mdi-map-plus" :label="t('map.form.submitBtn')" :loading="loading" />
        </div>
      </q-form>

      <!-- Step 2: the image of its first level (optional; the map's media folder exists now) -->
      <template v-else>
        <div class="seuil-dialog-body">
          <p class="mf-done"><q-icon name="mdi-check-circle-outline" size="18px" />{{ t('map.form.created') }}</p>
          <button type="button" class="mf-drop" :disabled="loading" @click="pickerOpen = true">
            <img v-if="imageId" :src="mediaUrl(imageId, true)" alt="" class="mf-preview" />
            <template v-else>
              <q-icon name="mdi-image-plus" size="32px" />
              <span class="mf-drop-label">{{ t('map.form.pickImage') }}</span>
            </template>
          </button>
          <!-- Size: filled from the image, always adjustable -->
          <div v-if="imageId" class="mf-row">
            <q-input
              v-model.number="imageSize.w"
              type="number"
              :label="t('map.stageForm.widthInput')"
              outlined dense
              class="mf-grow"
              :rules="[(val) => stageSideRule(val, t, false)]"
            >
              <template #prepend><q-icon name="mdi-arrow-expand-horizontal" size="18px" /></template>
            </q-input>
            <q-input
              v-model.number="imageSize.h"
              type="number"
              :label="t('map.stageForm.heightInput')"
              outlined dense
              class="mf-grow"
              :rules="[(val) => stageSideRule(val, t, false)]"
            >
              <template #prepend><q-icon name="mdi-arrow-expand-vertical" size="18px" /></template>
            </q-input>
          </div>
          <p class="seuil-dialog-hint">{{ imageId ? t('map.stageForm.sizeFromImage') : t('map.form.imageHint') }}</p>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('map.form.later')" :disable="loading" @click="onDialogOK(createdId)" />
          <q-btn
            unelevated no-caps class="seuil-dialog-ok" icon="mdi-check"
            :label="t('map.form.useImage')" :disable="!imageId || !sizeValid" :loading="loading"
            @click="saveImage"
          />
        </div>
      </template>
    </div>

    <MediaPickerDialog
      v-if="createdId"
      v-model="pickerOpen"
      :current-id="imageId"
      :folders="folders"
      :creat-folder="creatingFolder"
      @refresh="refreshFolders"
      @select="selectImage"
    />
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { gridSizeRule, stageSideRule } from 'src/components/map/mapRules';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const titleId = `map-form-${Math.random().toString(36).slice(2, 8)}`;
const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const loading = ref(false);
const error = ref('');

const form = ref({
  name: '',
  description: '',
  gridSize: 70,
});

// Step 2 state: the created map, its media folders, the chosen image.
const createdId = ref<string | null>(null);
const pickerOpen = ref(false);
const folders = ref<MediaFolder[]>([]);
const creatingFolder = ref<CreatingFolder>({ entityId: '', entityType: 'Map', name: null, parentId: null });
const imageId = ref<string | null>(null);
const imageSize = ref({ w: 0, h: 0 });
const sizeValid = computed(() => stageSideRule(imageSize.value.w, t, false) === true && stageSideRule(imageSize.value.h, t, false) === true);

/** Once the map exists, closing keeps it (the GM is taken to it). */
function close() {
  if (loading.value) return;
  if (createdId.value) onDialogOK(createdId.value);
  else onDialogCancel();
}

useEscapeToCancel(close, () => pickerOpen.value);

async function submitForm() {
  error.value = '';
  try {
    loading.value = true;
    const payload = {
      name: form.value.name.trim(),
      description: form.value.description,
      gridSize: Number(form.value.gridSize) || 0,
      stages: [],
      campaign: { id: campaignStore.currentCampaignId as string },
    } as unknown as MapDto;
    const id = await mapStore.createMap(payload, campaignStore.currentCampaignId as string);
    createdId.value = id;
    creatingFolder.value = { entityId: id, entityType: 'Map', name: null, parentId: null };
    await refreshFolders();
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}

async function refreshFolders() {
  if (createdId.value) folders.value = await mediaStore.fetchAllFolder('Map', createdId.value);
}

/** The level takes the image's size (same rule as the level settings). */
function selectImage(id: string) {
  imageId.value = id;
  const img = new Image();
  img.onload = () => { imageSize.value = { w: img.naturalWidth, h: img.naturalHeight }; };
  img.src = mediaUrl(id);
}

async function saveImage() {
  const campaignId = campaignStore.currentCampaignId;
  const map = mapStore.maps.find((m) => m.id === createdId.value);
  const stage = [...(map?.stages ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0))[0];
  if (!campaignId || !stage || !imageId.value) { onDialogOK(createdId.value); return; }
  error.value = '';
  loading.value = true;
  try {
    const w = Number(imageSize.value.w) || 0;
    const h = Number(imageSize.value.h) || 0;
    await mapStore.saveStageConfig({
      ...stage,
      mediaFileId: imageId.value,
      ...(w > 0 && h > 0 ? { width: w, height: h } : {}),
    }, campaignId);
    onDialogOK(createdId.value);
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.mf-done { display: flex; align-items: center; gap: 8px; margin: 0; color: #4ADE80; font-size: 0.875rem; }
.mf-drop {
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
.mf-drop:hover:not(:disabled) { background: rgba(253, 200, 0, 0.06); border-color: var(--sd-gold); }
.mf-drop:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.mf-drop-label { font-family: var(--sd-display); font-size: 1.05rem; }
.mf-preview { width: 100%; height: 100%; object-fit: cover; }
.mf-row { display: flex; gap: 8px; align-items: flex-start; }
.mf-grow { flex: 1; min-width: 0; }
</style>
