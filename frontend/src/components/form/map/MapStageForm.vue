<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="stage-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-layers-plus" size="16px" />
        </div>
        <div class="header-title">{{ t('map.stageForm.title') }}</div>
        <button class="header-close" @click="onDialogCancel">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </div>

      <q-form @submit="submitForm">
        <div class="dialog-body">

          <q-input
            v-model="form.name"
            :label="t('map.stageForm.nameInput')"
            outlined dense dark color="primary"
            class="dialog-input"
            :rules="[(val) => !!val || t('map.stageForm.nameRequired')]"
          >
            <template #prepend>
              <q-icon name="mdi-map-marker-radius-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <q-input
            v-model.number="form.level"
            type="number"
            :label="t('map.stageForm.levelInput')"
            outlined dense dark color="primary"
            class="dialog-input"
            :rules="[(val) => val !== null && val !== '' || t('map.stageForm.levelRequired')]"
          >
            <template #prepend>
              <q-icon name="mdi-stairs-up" color="primary" size="18px" />
            </template>
          </q-input>

          <div class="dims-row">
            <q-input
              v-model.number="form.width"
              type="number"
              :label="t('map.stageForm.widthInput')"
              outlined dense dark color="primary"
              class="dialog-input"
              :rules="[(val) => !!val || t('map.stageForm.dimRequired')]"
            >
              <template #prepend>
                <q-icon name="mdi-arrow-expand-horizontal" color="primary" size="18px" />
              </template>
            </q-input>

            <q-input
              v-model.number="form.height"
              type="number"
              :label="t('map.stageForm.heightInput')"
              outlined dense dark color="primary"
              class="dialog-input"
              :rules="[(val) => !!val || t('map.stageForm.dimRequired')]"
            >
              <template #prepend>
                <q-icon name="mdi-arrow-expand-vertical" color="primary" size="18px" />
              </template>
            </q-input>
          </div>

          <!-- Image de fond -->
          <div class="media-section">
            <div class="media-label">
              <q-icon name="mdi-image-outline" size="14px" class="media-label-icon" />
              {{ t('map.stageForm.bgImageLabel') }}
            </div>

            <div v-if="form.mediaFileId" class="media-preview">
              <q-img
                :src="mediaUrl(form.mediaFileId, true)"
                class="preview-img"
                ratio="1"
              />
              <div class="preview-info">
                <span class="preview-dims">{{ form.width }} × {{ form.height }} px</span>
                <button type="button" class="preview-remove" @click="form.mediaFileId = null">
                  <q-icon name="mdi-close" size="14px" />
                  {{ t('map.stageForm.removeImage') }}
                </button>
              </div>
            </div>

            <button type="button" class="btn-media" @click="openMediaExplorer = true">
              <q-icon name="mdi-image-search-outline" size="16px" />
              {{ form.mediaFileId ? t('map.stageForm.changeImage') : t('map.stageForm.chooseImage') }}
            </button>
          </div>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" :disabled="loading" @click="onDialogCancel">
            {{ t('common.cancel') }}
          </button>
          <q-btn
            type="submit"
            :label="t('map.stageForm.submitBtn')"
            no-caps
            :loading="loading"
            class="btn-submit"
          />
        </div>
      </q-form>
    </div>

    <!-- Media explorer dialog -->
    <q-dialog v-model="openMediaExplorer">
      <div class="media-explorer-card">
        <MediaExplorer
          :modelValue="folders"
          :baseFileUrl="`media/file`"
          :creatFolder="creatingFolder"
          @refresh="refresh"
          @select:file="selectFile"
        />
      </div>
    </q-dialog>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MediaExplorer from 'src/components/media/MediaExplorer.vue';
import { MediaStore } from 'src/stores/media';
import { mediaUrl } from 'src/utils/mediaUrl';

defineEmits([...useDialogPluginComponent.emits]);
const props = defineProps<{ idMap: string }>();

const { t } = useI18n();

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const mapStore = MapStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const loading = ref(false);
const openMediaExplorer = ref(false);

const folders = ref([]);
const creatingFolder = ref({
  entityId: '',
  entityType: '',
  name: null,
  parentId: null,
});

onMounted(async () => {
  await refresh();
  creatingFolder.value = {
    entityId: props.idMap,
    entityType: 'Map',
    name: null,
    parentId: null,
  };
});

async function refresh() {
  folders.value = await mediaStore.fetchAllFolder('Map', props.idMap);
}

const form = ref({
  name: '',
  width: 0,
  height: 0,
  level: 0,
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
  try {
    loading.value = true;
    const payload = {
      name: form.value.name,
      width: Number(form.value.width) || 0,
      height: Number(form.value.height) || 0,
      level: Number(form.value.level) || 0,
      mediaFileId: form.value.mediaFileId,
    } as unknown as MapStageDto;
    await mapStore.CreateMapStage(payload, props.idMap, campaignStore.currentCampaignId as string);
    onDialogOK();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.stage-dialog {
  width: 480px;
  max-width: 96vw;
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

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.header-close:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A5B4FC;
}

.dialog-body {
  flex: 1;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Largeur + Hauteur côte à côte */
.dims-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

/* ─── Section image ──────────────────────────────────── */
.media-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  background: rgba(99, 102, 241, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;
}

.media-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: rgba(165, 180, 252, 0.55);
}
.media-label-icon { color: #818CF8; }

.media-preview {
  display: flex;
  align-items: center;
  gap: 12px;
}
.preview-img {
  width: 64px;
  height: 64px;
  border-radius: 8px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  flex-shrink: 0;
  object-fit: cover;
}
.preview-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.preview-dims {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.60);
}
.preview-remove {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(248, 113, 113, 0.70);
  padding: 0;
  transition: color 120ms;
}
.preview-remove:hover { color: #F87171; }

.btn-media {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(167, 139, 250, 0.20);
  border-radius: 8px;
  padding: 7px 14px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #A5B4FC;
  cursor: pointer;
  transition: background 150ms, border-color 150ms;
  align-self: flex-start;
}
.btn-media:hover {
  background: rgba(99, 102, 241, 0.18);
  border-color: rgba(167, 139, 250, 0.40);
}

/* ─── Footer ─────────────────────────────────────────── */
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
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover:not([disabled]) {
  color: rgba(165, 180, 252, 0.90);
  background: rgba(255, 255, 255, 0.05);
}
.btn-cancel[disabled] { opacity: 0.4; cursor: not-allowed; }

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}

/* ─── Media explorer dialog ──────────────────────────── */
.media-explorer-card {
  width: 90rem;
  max-width: 80vw;
}

/* ─── Input overrides ────────────────────────────────── */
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
</style>
