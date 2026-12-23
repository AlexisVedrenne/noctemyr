<template>
  <div class="media-explorer">
    <q-splitter v-model="split" :limits="[18, 45]" unit="%" dark class="explorer-splitter">
      <!-- Left: folder tree -->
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

      <!-- Right: the folder's content; files dropped from the system land in it -->
      <template #after>
        <div
          class="right-pane"
          :class="{ 'right-pane--drag-over': isDragOver }"
          @dragenter="onDragEnter"
          @dragover="onDragOver"
          @dragleave="onDragLeave"
          @drop="onDrop"
        >
          <div class="right-toolbar">
            <nav class="breadcrumb-row" :aria-label="t('media.explorer.path')">
              <q-icon name="mdi-folder-outline" size="16px" class="breadcrumb-root-icon" />
              <template v-for="(crumb, idx) in breadcrumbs" :key="crumb.id">
                <q-icon v-if="idx > 0" name="mdi-chevron-right" size="14px" class="breadcrumb-sep" />
                <button
                  type="button"
                  class="breadcrumb-item"
                  :class="{ 'breadcrumb-item--active': idx === breadcrumbs.length - 1 }"
                  :aria-current="idx === breadcrumbs.length - 1 ? 'location' : undefined"
                  @click="selectFolder(crumb.id)"
                >{{ crumb.name }}</button>
              </template>
            </nav>

            <button
              type="button"
              class="btn-upload"
              :disabled="!selectedFolderId"
              @click="pickFiles"
            >
              <q-icon name="mdi-upload" size="18px" />
              {{ t('media.explorer.importBtn') }}
              <q-tooltip class="mt-pop" :delay="400">
                {{ selectedFolderId ? t('media.explorer.importInto', { name: currentFolder?.name }) : t('media.explorer.importNoFolder') }}
              </q-tooltip>
            </button>
          </div>

          <div class="content-area">
            <!-- Subfolders -->
            <section v-if="currentFolder?.subFolders?.length" class="content-section">
              <h3 class="section-label">
                <q-icon name="mdi-folder-multiple-outline" size="14px" />
                {{ t('media.explorer.folders') }}
              </h3>
              <div class="folder-grid">
                <button
                  v-for="sf in currentFolder.subFolders"
                  :key="sf.id"
                  type="button"
                  class="folder-card"
                  @click="selectFolder(sf.id)"
                >
                  <q-icon name="mdi-folder-outline" size="22px" class="folder-card-icon" />
                  <span class="folder-card-name">{{ sf.name }}</span>
                  <span class="folder-card-count">{{ sf.files?.length ?? 0 }}</span>
                </button>
              </div>
            </section>

            <!-- Files -->
            <MediaFileGrid
              v-if="currentFolder"
              :files="currentFolder.files ?? []"
              :current-id="currentId"
              @select="emit('select:file', $event)"
              @toggle-resource="onToggleResource"
              @delete="onDeleteFile"
            >
              <template #empty>
                <button type="button" class="drop-zone" @click="pickFiles">
                  <q-icon name="mdi-cloud-upload-outline" size="34px" />
                  <span class="drop-zone-title">{{ t('media.explorer.dropHere') }}</span>
                  <span class="drop-zone-hint">{{ t('media.explorer.dropHint', { types: acceptLabel }) }}</span>
                </button>
              </template>
            </MediaFileGrid>
            <div v-else class="drop-zone drop-zone--static">
              <q-icon name="mdi-folder-plus-outline" size="34px" />
              <span class="drop-zone-title">{{ t('media.explorer.noFolder') }}</span>
              <span class="drop-zone-hint">{{ t('media.explorer.noFolderHint') }}</span>
            </div>
          </div>

          <div v-if="isDragOver" class="drop-overlay">
            <q-icon name="mdi-cloud-upload-outline" size="44px" class="drop-overlay-icon" />
            <i18n-t keypath="media.explorer.dropInto" tag="span" class="drop-overlay-label">
              <template #name><strong>{{ currentFolder?.name }}</strong></template>
            </i18n-t>
          </div>
        </div>
      </template>
    </q-splitter>

    <!-- Hidden upload input -->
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
import { useQuasar } from 'quasar';
import loading from 'src/plugin/loading';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { useMediaUpload } from 'src/composables/ui/useMediaUpload';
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
  /** File already chosen in the form: marked "Current". */
  currentId?: string | null | undefined;
}>();

const emit = defineEmits<{
  (e: 'update:selectedFolder', id: string): void;
  (e: 'refresh'): void;
  (e: 'select:file', id: string): void;
}>();

const { t } = useI18n();
const $q = useQuasar();
const mediaStore = MediaStore();

const split = ref(26);
const selectedFolderId = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const acceptAttr = computed(() => props.accept ?? 'image/*');
const acceptLabel = computed(() => {
  if (acceptAttr.value.startsWith('audio')) return t('media.explorer.typeAudio');
  if (acceptAttr.value.startsWith('image')) return t('media.explorer.typeImage');
  return acceptAttr.value;
});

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
  $q.dialog({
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

.media-explorer { height: 100%; min-height: 0; display: flex; flex-direction: column; color: var(--sd-ink); }
.explorer-splitter { flex: 1; min-height: 0; }
.explorer-splitter :deep(.q-splitter__separator) { background: var(--sd-line-soft) !important; width: 1px !important; }
.explorer-splitter :deep(.q-splitter__separator-area) { width: 9px; }

.right-pane { position: relative; height: 100%; display: flex; flex-direction: column; min-height: 0; }
.right-pane--drag-over { outline: 2px dashed var(--sd-gold); outline-offset: -4px; }
.right-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--sd-line-soft); }

.breadcrumb-row { flex: 1; min-width: 0; display: flex; align-items: center; gap: 2px; overflow: hidden; }
.breadcrumb-root-icon { color: var(--sd-gold); flex-shrink: 0; margin-right: 4px; }
.breadcrumb-sep { color: var(--sd-ink-muted); flex-shrink: 0; }
.breadcrumb-item {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 6px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--sd-ink-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;

  &:hover { color: var(--sd-ink); background: rgba(255, 255, 255, 0.05); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
  &--active { color: var(--sd-ink); font-family: var(--sd-display); font-size: 1rem; cursor: default; }
  &--active:hover { background: none; }
}

.btn-upload {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px 0 10px;
  border: 0;
  border-radius: 4px;
  background: var(--sd-gold);
  color: #111827;
  font-family: var(--sd-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--sd-gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms ease;

  &:hover:not(:disabled) { background: var(--sd-gold-hover); }
  &:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 var(--sd-gold-line); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 3px; }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
}

.content-area { flex: 1; min-height: 0; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 20px; }

.folder-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.folder-card {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 10px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
  color: var(--sd-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.12s;

  &:hover { border-color: var(--sd-gold-line); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}
.folder-card-icon { color: var(--sd-gold); flex-shrink: 0; }
.folder-card-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; }
.folder-card-count { color: var(--sd-ink-muted); font-size: 0.6875rem; }

/* Empty folder: the drop zone, also a button for the file picker */
.drop-zone {
  width: 100%;
  min-height: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  border: 2px dashed var(--sd-gold-line);
  border-radius: 8px;
  background: rgba(253, 200, 0, 0.03);
  color: var(--sd-gold);
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s;

  &:hover { background: rgba(253, 200, 0, 0.07); border-color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
  &--static { cursor: default; color: var(--sd-ink-muted); border-color: var(--sd-line-soft); }
  &--static:hover { background: rgba(253, 200, 0, 0.03); border-color: var(--sd-line-soft); }
}
.drop-zone-title { font-family: var(--sd-display); font-size: 1.15rem; color: var(--sd-ink); }
.drop-zone-hint { font-size: 0.75rem; color: var(--sd-ink-muted); }

/* Dragging files over the pane (opaque: no blur over the content) */
.drop-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(4, 8, 15, 0.9);
  pointer-events: none;
}
.drop-overlay-icon { color: var(--sd-gold); }
.drop-overlay-label { font-size: 0.875rem; color: var(--sd-ink-muted); text-align: center; }
.drop-overlay-label strong { color: var(--sd-gold); font-weight: 400; }
</style>
