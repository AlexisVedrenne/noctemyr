<template>
  <div class="media-explorer">

    <q-splitter v-model="split" :limits="[15, 85]" unit="%" dark class="explorer-splitter">

      <!-- ── Panneau gauche : arbre des dossiers ── -->
      <template #before>
        <MediaFolderTree
          v-model:selected="selectedFolderId"
          :folders="modelValue"
          @refresh="emit('refresh')"
          @create-root="openCreateDialog(null)"
          @add-subfolder="openCreateDialog"
          @rename="openRenameDialog"
          @delete="onDeleteFolder"
        />
      </template>

      <!-- ── Panneau droit : contenu du dossier ── -->
      <template #after>
        <div
          class="right-pane"
          :class="{ 'right-pane--drag-over': isDragOver }"
          @dragenter="onDragEnter"
          @dragover="onDragOver"
          @dragleave="onDragLeave"
          @drop="onDrop"
        >

          <!-- Barre breadcrumb + actions -->
          <div class="right-toolbar">
            <div class="breadcrumb-row">
              <q-icon name="mdi-folder-outline" size="14px" class="breadcrumb-root-icon" />
              <template v-for="(crumb, idx) in breadcrumbs" :key="crumb.id">
                <span class="breadcrumb-sep" v-if="idx > 0">/</span>
                <button
                  class="breadcrumb-item"
                  :class="{ 'breadcrumb-item--active': idx === breadcrumbs.length - 1 }"
                  @click="selectFolder(crumb.id)"
                >{{ crumb.name }}</button>
              </template>
            </div>

            <button
              type="button"
              class="btn-upload"
              :disabled="!selectedFolderId"
              :title="selectedFolderId ? undefined : $t('media.explorer.importNoFolder')"
              @click="pickFiles"
            >
              <q-icon name="mdi-upload" size="15px" />
              {{ $t('media.explorer.importBtn') }}
              <q-tooltip v-if="selectedFolderId" :delay="400">
                {{ $t('media.explorer.importInto', { name: currentFolder?.name }) }}
              </q-tooltip>
            </button>
          </div>

          <div class="right-separator" />

          <div class="content-area">

            <!-- Sous-dossiers -->
            <div v-if="currentFolder?.subFolders?.length" class="content-section">
              <div class="section-label">
                <q-icon name="mdi-folder-multiple-outline" size="13px" />
                {{ $t('media.explorer.folders') }}
              </div>
              <div class="folder-grid">
                <div
                  v-for="sf in currentFolder.subFolders"
                  :key="sf.id"
                  class="folder-card"
                  @click="selectFolder(sf.id)"
                >
                  <q-icon name="mdi-folder" size="22px" class="folder-card-icon" />
                  <span class="folder-card-name">{{ sf.name }}</span>
                </div>
              </div>
            </div>

            <!-- Fichiers -->
            <MediaFileGrid
              :files="currentFolder?.files ?? []"
              @select="emit('select:file', $event)"
              @toggle-resource="onToggleResource"
              @delete="onDeleteFile"
            />

          </div>
          <!-- Drop overlay -->
          <div v-if="isDragOver" class="drop-overlay">
            <q-icon name="mdi-cloud-upload-outline" size="44px" class="drop-overlay-icon" />
            <i18n-t keypath="media.explorer.dropInto" tag="span" class="drop-overlay-label">
              <template #name><strong>{{ currentFolder?.name }}</strong></template>
            </i18n-t>
          </div>

        </div>
      </template>
    </q-splitter>

    <!-- Input upload caché -->
    <input
      ref="fileInput"
      type="file"
      :accept="acceptAttr"
      multiple
      style="display: none"
      @change="onFileSelected"
    />

    <MediaNameDialog
      v-model:open="renameDialog.open"
      v-model:name="renameDialog.name"
      icon="mdi-pencil-outline"
      :title="t('media.explorer.renameTitle')"
      :label="t('media.explorer.newName')"
      :submit-label="t('media.explorer.rename')"
      :loading="busy"
      :error="renameDialog.error"
      @submit="confirmRename"
    />

    <MediaNameDialog
      v-model:open="createDialog.open"
      v-model:name="createDialog.name"
      icon="mdi-folder-plus-outline"
      :title="t('media.explorer.newFolder')"
      :label="t('media.explorer.folderName')"
      :submit-label="t('media.explorer.create')"
      :loading="busy"
      :error="createDialog.error"
      @submit="confirmCreate"
    />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { MediaStore } from 'src/stores/media';
import { Dialog } from 'quasar';
import loading from 'src/plugin/loading';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { useMediaUpload } from 'src/composables/useMediaUpload';
import type { CreatingFolder, MediaFile, MediaFolder } from './mediaTypes';
import MediaFolderTree from './MediaFolderTree.vue';
import MediaFileGrid from './MediaFileGrid.vue';
import MediaNameDialog from './MediaNameDialog.vue';

/**
 * Media folders of one entity (a Map, a Character...): folder tree, file grid, upload
 * (picker or drag & drop). Emits `select:file` with the picked file id.
 */
const props = defineProps<{
  modelValue: MediaFolder[];
  creatFolder: CreatingFolder;
  /** `accept` of the upload input, "image/*" by default. */
  accept?: string;
}>();

const emit = defineEmits<{
  (e: 'update:selectedFolder', id: string): void;
  (e: 'refresh'): void;
  (e: 'select:file', id: string): void;
}>();

const { t } = useI18n();
const mediaStore = MediaStore();

const split = ref(25);
const selectedFolderId = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const acceptAttr = computed(() => props.accept ?? 'image/*');

// ── Folder navigation ──────────────────────────────────────

function findFolder(id: string, list: MediaFolder[]): MediaFolder | null {
  for (const f of list || []) {
    if (f.id === id) return f;
    const hit = findFolder(id, f.subFolders || []);
    if (hit) return hit;
  }
  return null;
}

const currentFolder = computed<MediaFolder | null>(() => {
  if (!selectedFolderId.value) return props.modelValue?.[0] ?? null;
  return findFolder(selectedFolderId.value, props.modelValue);
});

function buildBreadcrumbs(
  id: string,
  list: MediaFolder[],
  trail: { id: string; name: string }[] = [],
): { id: string; name: string }[] {
  for (const f of list || []) {
    const nextTrail = [...trail, { id: f.id, name: f.name }];
    if (f.id === id) return nextTrail;
    const hit = buildBreadcrumbs(id, f.subFolders || [], nextTrail);
    if (hit.length) return hit;
  }
  return [];
}

const breadcrumbs = computed(() =>
  currentFolder.value ? buildBreadcrumbs(currentFolder.value.id, props.modelValue) : [],
);

function selectFolder(id: string) {
  selectedFolderId.value = id;
}

watch(selectedFolderId, (id) => {
  if (id) emit('update:selectedFolder', id);
});

// Keep a valid selection when the folders reload (first folder by default).
watch(
  () => props.modelValue,
  (list) => {
    if (!list?.length) {
      selectedFolderId.value = null;
      return;
    }
    if (!selectedFolderId.value || !findFolder(selectedFolderId.value, list)) {
      selectedFolderId.value = list[0]!.id;
    }
  },
  { deep: true, immediate: true },
);

// ── Create / rename folder ─────────────────────────────────

const busy = ref(false);
const createDialog = ref({ open: false, name: '', parentId: null as string | null, error: '' });
const renameDialog = ref({ open: false, name: '', folderId: null as string | null, error: '' });

function openCreateDialog(parentId: string | null) {
  createDialog.value = { open: true, name: '', parentId, error: '' };
}

function openRenameDialog(folder: { id: string; name: string }) {
  renameDialog.value = { open: true, name: folder.name, folderId: folder.id, error: '' };
}

// A failure stays in the name dialog, with the name typed.
async function confirmCreate() {
  const name = createDialog.value.name.trim();
  if (!name) return;
  createDialog.value.error = '';
  try {
    busy.value = true;
    await mediaStore.createFolder({
      entityId: props.creatFolder.entityId,
      entityType: props.creatFolder.entityType,
      name,
      parentId: createDialog.value.parentId,
    });
    emit('refresh');
    createDialog.value.open = false;
  } catch (e: unknown) {
    createDialog.value.error = apiErrorMessage(e);
  } finally {
    busy.value = false;
  }
}

async function confirmRename() {
  // The folder the menu was opened on, not the current selection.
  const name = renameDialog.value.name.trim();
  if (!renameDialog.value.folderId || !name) return;
  renameDialog.value.error = '';
  try {
    busy.value = true;
    await mediaStore.renameFolder({ id: renameDialog.value.folderId, name });
    emit('refresh');
    renameDialog.value.open = false;
  } catch (e: unknown) {
    renameDialog.value.error = apiErrorMessage(e);
  } finally {
    busy.value = false;
  }
}

// ── Upload ─────────────────────────────────────────────────

const { uploadFiles, isDragOver, onDragEnter, onDragOver, onDragLeave, onDrop } = useMediaUpload({
  accept: () => acceptAttr.value,
  dropFolderId: () => selectedFolderId.value,
  onUploaded: () => emit('refresh'),
});

let uploadTargetFolderId: string | null = null;

function pickFiles() {
  uploadTargetFolderId = selectedFolderId.value;
  fileInput.value?.click();
}

async function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  const folderId = uploadTargetFolderId;
  uploadTargetFolderId = null;
  input.value = '';
  if (!files.length || !folderId) return;
  await uploadFiles(files, folderId);
}

// ── Delete / resource ──────────────────────────────────────

function confirmDelete(title: string, message: string, loadingMessage: string, action: () => Promise<unknown>) {
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: { title, message, confirmLabel: t('media.explorer.delete') },
  }).onOk(() => {
    loading.showLoading(loadingMessage);
    void action()
      .then(() => emit('refresh'))
      .finally(() => loading.hideLoading());
  });
}

function onDeleteFolder(folder: { id: string; name: string }) {
  confirmDelete(
    t('media.explorer.deleteFolderTitle'),
    t('media.explorer.deleteFolderMsg', { name: folder.name }),
    t('media.explorer.deletingFolder'),
    () => mediaStore.deleteFolder(folder.id),
  );
}

function onDeleteFile(file: MediaFile) {
  confirmDelete(
    t('media.explorer.deleteFileTitle'),
    t('media.explorer.deleteFileMsg', { name: file.name }),
    t('media.explorer.deletingFile'),
    () => mediaStore.deleteFile(file.id),
  );
}

async function onToggleResource(file: MediaFile) {
  // Optimistic, rolled back when the server refuses.
  const next = !file.isResource;
  file.isResource = next;
  if (!(await mediaStore.toggleResource(file.id, next))) file.isResource = !next;
}
</script>

<style scoped lang="scss">
@use './media-ui';

/* ─── Root ───────────────────────────────────────────── */
.media-explorer {
  background: rgba(14, 12, 28, 0.98);
  color: #EEF2FF;
  min-height: 50vh;
  display: flex;
  flex-direction: column;
}

/* ─── Splitter overrides ─────────────────────────────── */
.explorer-splitter {
  flex: 1;
  min-height: 50vh;
}
:deep(.q-splitter__separator) {
  background: rgba(167, 139, 250, 0.12) !important;
  width: 1px !important;
}
:deep(.q-splitter__separator-area) {
  width: 9px;
}

/* ─── Right pane ─────────────────────────────────────── */
.right-pane {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 50vh;
  position: relative;
}
.right-pane--drag-over {
  outline: 2px dashed rgba(99, 102, 241, 0.55);
  outline-offset: -3px;
  border-radius: 0 0 4px 4px;
}
.drop-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(14, 12, 28, 0.80);
  backdrop-filter: blur(4px);
  pointer-events: none;
}
.drop-overlay-icon { color: #818CF8; }
.drop-overlay-label {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: rgba(165, 180, 252, 0.85);
  text-align: center;
}
.drop-overlay-label strong { color: #A5B4FC; }
.right-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  gap: 10px;
}

/* Breadcrumb */
.breadcrumb-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.breadcrumb-root-icon { color: rgba(165, 180, 252, 0.35); flex-shrink: 0; }
.breadcrumb-sep {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.25);
  flex-shrink: 0;
}
.breadcrumb-item {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  padding: 2px 4px;
  border-radius: 4px;
  transition: color 120ms, background 120ms;
  white-space: nowrap;
}
.breadcrumb-item:hover { color: #A5B4FC; background: rgba(99, 102, 241, 0.10); }
.breadcrumb-item--active { color: #818CF8; font-weight: 500; cursor: default; }
.breadcrumb-item--active:hover { background: none; }

/* Upload btn */
.btn-upload {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(167, 139, 250, 0.20);
  border-radius: 8px;
  padding: 5px 12px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  color: #A5B4FC;
  cursor: pointer;
  transition: background 150ms, border-color 150ms;
  white-space: nowrap;
  flex-shrink: 0;
}
.btn-upload:hover:not([disabled]) {
  background: rgba(99, 102, 241, 0.18);
  border-color: rgba(167, 139, 250, 0.40);
}
.btn-upload[disabled] { opacity: 0.35; cursor: not-allowed; }
.right-separator {
  height: 1px;
  background: rgba(167, 139, 250, 0.08);
  flex-shrink: 0;
}

/* ─── Content area ───────────────────────────────────── */
.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ─── Folder grid ────────────────────────────────────── */
.folder-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}
.folder-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  background: rgba(30, 27, 75, 0.50);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;
  cursor: pointer;
  transition: background 150ms, border-color 150ms, transform 150ms;
}
.folder-card:hover {
  background: rgba(99, 102, 241, 0.12);
  border-color: rgba(167, 139, 250, 0.28);
  transform: translateY(-2px);
}
.folder-card-icon { color: #FBBF24; }
.folder-card-name {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(238, 242, 255, 0.75);
  text-align: center;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  width: 100%;
}
</style>
