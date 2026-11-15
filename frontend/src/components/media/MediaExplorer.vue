<template>
  <div class="media-explorer">

    <q-splitter v-model="split" :limits="[15, 85]" unit="%" dark class="explorer-splitter">

      <!-- ── Panneau gauche : arbre des dossiers ── -->
      <template #before>
        <div class="left-pane media-left-pane">

          <div class="left-toolbar">
            <q-input
              v-model="filter"
              :placeholder="$t('media.explorer.search')"
              outlined dense dark color="primary"
              class="dialog-input flex-1"
            >
              <template #prepend>
                <q-icon name="mdi-magnify" size="15px" color="primary" />
              </template>
            </q-input>
            <button class="action-btn" @click="$emit('refresh')">
              <q-icon name="mdi-refresh" size="16px" />
              <q-tooltip>{{ $t('media.explorer.refresh') }}</q-tooltip>
            </button>
            <button class="action-btn action-btn--primary" @click="onCreateFolderInCurrent()">
              <q-icon name="mdi-folder-plus-outline" size="16px" />
              <q-tooltip>{{ $t('media.explorer.newFolder') }}</q-tooltip>
            </button>
          </div>

          <q-tree
            v-if="treeNodes.length"
            :nodes="treeNodes"
            node-key="id"
            label-key="label"
            children-key="children"
            :filter="filter"
            v-model:selected="selectedFolderId"
            default-expand-all
            dark
            class="folder-tree"
          >
            <template #default-header="{ node }">
              <div class="tree-node">
                <q-icon
                  :name="currentFolder?.name === node.label ? 'mdi-folder-open' : 'mdi-folder'"
                  size="16px"
                  class="tree-node-icon"
                />
                <span class="tree-node-label">{{ node.label }}</span>
                <q-menu context-menu @before-show="selectFolder(node.id)">
                  <div class="ctx-menu">
                    <button class="ctx-item" @click="onAddSubfolder(node.id)">
                      <q-icon name="mdi-folder-plus-outline" size="14px" />
                      {{ $t('media.explorer.subFolder') }}
                    </button>
                    <button class="ctx-item" @click="openRenameDialog(node)">
                      <q-icon name="mdi-pencil-outline" size="14px" />
                      {{ $t('media.explorer.rename') }}
                    </button>
                    <div class="ctx-divider" />
                    <button class="ctx-item ctx-item--danger" @click="onDeleteFolder()">
                      <q-icon name="mdi-delete-outline" size="14px" />
                      {{ $t('media.explorer.delete') }}
                    </button>
                  </div>
                </q-menu>
              </div>
            </template>
          </q-tree>

          <div v-else class="empty-tree">
            <q-icon name="mdi-folder-outline" size="24px" class="empty-tree-icon" />
            <span>{{ $t('media.explorer.noFolder') }}</span>
          </div>
        </div>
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
              class="btn-upload"
              :disabled="!selectedFolderId"
              @click="emitUpload(selectedFolderId!)"
            >
              <q-icon name="mdi-upload" size="15px" />
              {{ $t('media.explorer.importBtn') }}
              <q-tooltip :delay="400">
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
            <div class="content-section">
              <div class="section-header">
                <div class="section-label">
                  <q-icon name="mdi-image-multiple-outline" size="13px" />
                  {{ $t('media.explorer.files') }}
                  <span class="section-count">{{ filteredFiles.length }}</span>
                </div>
                <q-input
                  v-model="fileFilter"
                  :placeholder="$t('media.explorer.filter')"
                  outlined dense dark color="primary"
                  class="dialog-input file-search"
                >
                  <template #prepend>
                    <q-icon name="mdi-magnify" size="14px" color="primary" />
                  </template>
                </q-input>
              </div>

              <div v-if="filteredFiles.length" class="file-grid">
                <div
                  v-for="(f, index) in filteredFiles"
                  :key="index"
                  class="file-card"
                  @click="selectFile(f.id)"
                >
                  <div class="file-thumb">
                    <div v-if="isAudio(f)" class="file-thumb-audio">
                      <q-icon name="mdi-music-note" size="30px" />
                    </div>
                    <q-img
                      v-else
                      :src="mediaUrl(f.id, true)"
                      class="file-thumb-img"
                    />
                  </div>
                  <div class="file-info">
                    <div class="file-name" :title="f.name">{{ f.name }}</div>
                    <div class="file-size">{{ humanSize(f.size) }}</div>
                  </div>

                  <button
                    class="file-resource-btn"
                    :class="{ 'file-resource-btn--active': f.isResource }"
                    @click.stop="onToggleResource(f)"
                  >
                    <q-icon :name="f.isResource ? 'mdi-star' : 'mdi-star-outline'" size="14px" />
                    <q-tooltip :delay="400">{{ f.isResource ? $t('media.explorer.unpin') : $t('media.explorer.pin') }}</q-tooltip>
                  </button>

                  <q-menu context-menu>
                    <div class="ctx-menu">
                      <button class="ctx-item ctx-item--danger" @click="onDeleteFile(f)">
                        <q-icon name="mdi-delete-outline" size="14px" />
                        {{ $t('media.explorer.delete') }}
                      </button>
                    </div>
                  </q-menu>
                </div>
              </div>

              <div v-else class="empty-files">
                <q-icon name="mdi-image-off-outline" size="28px" class="empty-files-icon" />
                <span>{{ $t('media.explorer.noFiles') }}</span>
              </div>
            </div>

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
      :accept="props.accept ?? 'image/*'"
      multiple
      style="display: none"
      @change="onFileSelected"
    />

    <!-- Dialog renommer -->
    <q-dialog v-model="renameDialog.open">
      <div class="mini-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-pencil-outline" size="14px" />
          </div>
          <div class="header-title">{{ $t('media.explorer.renameTitle') }}</div>
          <button class="header-close" @click="renameDialog.open = false">
            <q-icon name="mdi-close" size="14px" />
          </button>
        </div>
        <q-form @submit="confirmRename">
          <div class="dialog-body">
            <q-input
              v-model="renameDialog.newName"
              :label="$t('media.explorer.newName')"
              outlined dense dark color="primary"
              class="dialog-input"
              autofocus
            />
          </div>
          <div class="dialog-footer">
            <button type="button" class="btn-cancel" :disabled="isRenaming" @click="renameDialog.open = false">
              {{ $t('media.explorer.cancel') }}
            </button>
            <q-btn type="submit" :label="$t('media.explorer.rename')" no-caps :loading="isRenaming" class="btn-submit" />
          </div>
        </q-form>
      </div>
    </q-dialog>

    <!-- Dialog créer dossier -->
    <q-dialog v-model="createFolderModal.open">
      <div class="mini-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-folder-plus-outline" size="14px" />
          </div>
          <div class="header-title">{{ $t('media.explorer.newFolder') }}</div>
          <button class="header-close" @click="createFolderModal.open = false">
            <q-icon name="mdi-close" size="14px" />
          </button>
        </div>
        <q-form @submit="confirmCreated">
          <div class="dialog-body">
            <q-input
              v-model="createFolderModal.name"
              :label="$t('media.explorer.folderName')"
              outlined dense dark color="primary"
              class="dialog-input"
              autofocus
            />
          </div>
          <div class="dialog-footer">
            <button type="button" class="btn-cancel" :disabled="isCreating" @click="createFolderModal.open = false">
              {{ $t('media.explorer.cancel') }}
            </button>
            <q-btn type="submit" :label="$t('media.explorer.create')" no-caps :loading="isCreating" class="btn-submit" />
          </div>
        </q-form>
      </div>
    </q-dialog>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { MediaStore } from 'src/stores/media';
import { mediaUrl } from 'src/utils/mediaUrl';
import dialog from 'src/plugin/dialog';
import notify from 'src/plugin/notify';
import loading from 'src/plugin/loading';

interface MediaFile {
  id: string;
  name: string;
  path: string;
  mimeType: string;
  size: number;
  isActive: boolean;
  isResource: boolean;
  createdAt: string;
}

interface MediaFolder {
  id: string;
  name: string;
  subFolders?: MediaFolder[];
  files?: MediaFile[];
}

interface CreatingFolder {
  entityId: string;
  entityType: string;
  name: string | null;
  parentId: string | null;
}

interface Node {
  id: string;
  label: string;
}

const { t } = useI18n();
const mediaStore = MediaStore();

const props = defineProps<{
  modelValue: MediaFolder[];
  creatFolder: CreatingFolder;
  baseFileUrl: string;
  accept?: string;
}>();

const emit = defineEmits<{
  (e: 'update:selectedFolder', id: string): void;
  (e: 'create-folder', payload: { parentId: string | null; currentFolderId: string | null }): void;
  (e: 'refresh'): void;
  (e: 'upload', payload: { folderId: string }): void;
  (e: 'select:file', id: string): void;
}>();

const split = ref(25);
const filter = ref('');
const fileFilter = ref('');
const selectedFolderId = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const uploadTargetFolderId = ref<string | null>(null);
const dragCounter = ref(0);
const isDragOver = computed(() => dragCounter.value > 0 && !!selectedFolderId.value);
const createFolderModal = ref({
  open: false,
  name: '',
  parentId: null as string | null,
});
const isCreating = ref(false);
const renameDialog = ref({
  open: false,
  nodeId: null as string | null,
  newName: '',
});
const isRenaming = ref(false);

function openRenameDialog(node: Node) {
  renameDialog.value.open = true;
  renameDialog.value.nodeId = node.id;
  renameDialog.value.newName = node.label;
}

function selectFile(mediaFileId: string) {
  emit('select:file', mediaFileId);
}

async function confirmRename() {
  if (!renameDialog.value.nodeId) return;
  try {
    isRenaming.value = true;
    const node = findNodeById(renameDialog.value.nodeId);
    if (node) node.label = renameDialog.value.newName;
    await mediaStore.renameFolder({ id: selectedFolderId.value, name: renameDialog.value.newName });
    emit('refresh');
    renameDialog.value.open = false;
  } finally {
    isRenaming.value = false;
  }
}

function findNodeById(id: string | null) {
  return treeNodes.value.find((n) => n.id == id);
}

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

const treeNodes = computed<TreeNode[]>(() => {
  const toNode = (f: MediaFolder): TreeNode => ({
    id: f.id,
    label: f.name,
    children: (f.subFolders || []).map(toNode),
  });
  return (props.modelValue || []).map(toNode);
});

function findFolder(id: string, list: MediaFolder[]): MediaFolder | null {
  for (const f of list || []) {
    if (f.id === id) return f;
    const hit = findFolder(id, f.subFolders || []);
    if (hit) return hit;
  }
  return null;
}

const currentFolder = computed<MediaFolder | null>(() => {
  if (!selectedFolderId.value) return (props.modelValue && props.modelValue[0]) || null;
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

const filteredFiles = computed(() => {
  const files = currentFolder.value?.files || [];
  if (!fileFilter.value) return files;
  const q = fileFilter.value.toLowerCase();
  return files.filter((f) => (f.name || '').toLowerCase().includes(q));
});

function selectFolder(id: string) {
  selectedFolderId.value = id;
  emit('update:selectedFolder', id);
}

function emitUpload(folderId: string) {
  uploadTargetFolderId.value = folderId;
  fileInput.value?.click();
}

function onAddSubfolder(parentId: string) {
  createFolderModal.value.parentId = parentId;
  createFolderModal.value.open = true;
}

function onCreateFolderInCurrent() {
  createFolderModal.value.parentId = null;
  createFolderModal.value.open = true;
}

async function confirmCreated() {
  const payload = {
    entityId: props.creatFolder.entityId,
    entityType: props.creatFolder.entityType,
    name: createFolderModal.value.name,
    parentId: createFolderModal.value.parentId,
  };
  try {
    isCreating.value = true;
    await mediaStore.createFolder(payload);
    emit('refresh');
    createFolderModal.value.open = false;
  } finally {
    createFolderModal.value.name = '';
    createFolderModal.value.parentId = null;
    isCreating.value = false;
  }
}

const AUDIO_EXT = /\.(mp3|ogg|wav|flac|m4a|aac|opus|weba|webm)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|bmp|webp|svg)$/i;

function matchesAccept(file: File, accept: string): boolean {
  return accept.split(',').some((token) => {
    const pattern = token.trim();
    if (pattern.endsWith('/*')) {
      const category = pattern.slice(0, -2); // 'audio' | 'image' | ...
      if (file.type) return file.type.startsWith(category + '/');
      if (category === 'audio') return AUDIO_EXT.test(file.name);
      if (category === 'image') return IMAGE_EXT.test(file.name);
      return false;
    }
    if (pattern.startsWith('.')) return file.name.toLowerCase().endsWith(pattern.toLowerCase());
    return file.type === pattern;
  });
}

function isAudio(f: MediaFile): boolean {
  return f.mimeType?.startsWith('audio/') || /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name);
}

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

async function uploadFiles(files: File[], folderId: string) {
  const accept = props.accept ?? 'image/*';
  const accepted = files.filter((f) => matchesAccept(f, accept));
  if (!accepted.length) {
    notify.errorNotify(t('media.explorer.unsupportedFormat'));
    return;
  }
  const oversized = accepted.filter((f) => f.size > MAX_UPLOAD_BYTES);
  if (oversized.length) {
    notify.errorNotify(t('media.explorer.tooBig', { names: oversized.map((f) => f.name).join(', ') }));
    return;
  }
  try {
    loading.showLoading(t('media.explorer.importing'));
    for (const file of accepted) {
      const form = new FormData();
      form.append('file', file);
      form.append('folderId', folderId);
      await mediaStore.upload(form);
    }
    emit('refresh');
  } finally {
    loading.hideLoading();
  }
}

async function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  const folderId = uploadTargetFolderId.value;
  uploadTargetFolderId.value = null;
  input.value = '';
  if (!files.length || !folderId) return;
  await uploadFiles(files, folderId);
}

function onDragEnter(e: DragEvent) {
  e.preventDefault();
  dragCounter.value++;
}

function onDragOver(e: DragEvent) {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = selectedFolderId.value ? 'copy' : 'none';
}

function onDragLeave() {
  dragCounter.value--;
}

async function onDrop(e: DragEvent) {
  e.preventDefault();
  dragCounter.value = 0;
  if (!selectedFolderId.value || !e.dataTransfer?.files.length) return;
  await uploadFiles(Array.from(e.dataTransfer.files), selectedFolderId.value);
}

function onDeleteFolder() {
  dialog.showDialog(
    t('media.explorer.warning'),
    t('media.explorer.deleteFolderMsg', { name: currentFolder.value?.name }),
    t('media.explorer.confirmDelete'),
    async () => {
      try {
        loading.showLoading(t('media.explorer.deletingFolder'));
        await mediaStore.deleteFolder(selectedFolderId.value);
        emit('refresh');
      } finally {
        loading.hideLoading();
      }
    },
  );
}

function onDeleteFile(file: MediaFile) {
  dialog.showDialog(
    t('media.explorer.warning'),
    t('media.explorer.deleteFileMsg', { name: file.name }),
    t('media.explorer.confirmDelete'),
    async () => {
      try {
        loading.showLoading(t('media.explorer.deletingFile'));
        await mediaStore.deleteFile(file.id);
        emit('refresh');
      } finally {
        loading.hideLoading();
      }
    },
  );
}

async function onToggleResource(file: MediaFile) {
  const next = !file.isResource;
  file.isResource = next;
  await mediaStore.toggleResource(file.id, next);
}

function humanSize(bytes: number) {
  if (!bytes && bytes !== 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

onMounted(() => {
  if (!selectedFolderId.value && props.modelValue?.length) {
    selectedFolderId.value = props.modelValue[0]?.id || null;
  }
});

watch(
  () => props.modelValue,
  (list) => {
    if (!list || !list.length) {
      selectedFolderId.value = null;
      return;
    }
    if (selectedFolderId.value) {
      const exists = !!findFolder(selectedFolderId.value, list);
      if (!exists) selectedFolderId.value = list[0]!.id;
    } else {
      selectedFolderId.value = list[0]!.id;
    }
  },
  { deep: true },
);
</script>

<style scoped>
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

/* ─── Left pane ──────────────────────────────────────── */
.left-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 10px 14px 14px;
  border-right: 1px solid rgba(167, 139, 250, 0.10);
  height: 100%;
  min-height: 50vh;
}

.left-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.flex-1 { flex: 1; }

/* ─── Tree ───────────────────────────────────────────── */
.folder-tree {
  flex: 1;
  overflow-y: auto;
}
:deep(.q-tree__node--selected > .q-tree__node-header) {
  background: rgba(99, 102, 241, 0.15) !important;
  border-radius: 6px;
}
:deep(.q-tree__node-header:hover) {
  background: rgba(99, 102, 241, 0.08);
  border-radius: 6px;
}
:deep(.q-tree__arrow) { color: rgba(165, 180, 252, 0.40); }
:deep(.q-tree__node-header-content) { color: #EEF2FF; }

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tree-node-icon { color: #FBBF24; flex-shrink: 0; }
.tree-node-label {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-tree {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 12px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.35);
  text-align: center;
}
.empty-tree-icon { color: rgba(165, 180, 252, 0.18); }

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

.content-section { display: flex; flex-direction: column; gap: 10px; }

.section-label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.45);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.section-count {
  font-size: 10px;
  font-weight: 600;
  background: rgba(99, 102, 241, 0.15);
  border-radius: 10px;
  padding: 1px 6px;
  color: #818CF8;
}
.file-search { max-width: 160px; }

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

/* ─── File grid ──────────────────────────────────────── */
.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}

.file-card {
  display: flex;
  flex-direction: column;
  position: relative;
  background: rgba(30, 27, 75, 0.50);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: background 150ms, border-color 150ms, transform 150ms;
}
.file-card:hover {
  background: rgba(99, 102, 241, 0.12);
  border-color: rgba(99, 102, 241, 0.35);
  transform: translateY(-2px);
}

.file-resource-btn {
  position: absolute;
  top: 5px;
  right: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 5px;
  background: rgba(14, 12, 28, 0.65);
  color: rgba(165, 180, 252, 0.35);
  cursor: pointer;
  opacity: 0;
  transition: opacity 120ms, color 120ms, background 120ms;
}
.file-card:hover .file-resource-btn { opacity: 1; }
.file-resource-btn:hover { background: rgba(30, 27, 75, 0.90); color: #FBBF24; }
.file-resource-btn--active {
  opacity: 1;
  color: #FBBF24;
  background: rgba(14, 12, 28, 0.65);
}

.file-thumb {
  height: 90px;
  background: rgba(99, 102, 241, 0.06);
  overflow: hidden;
}
.file-thumb-img { width: 100%; height: 100%; }
.file-thumb-audio {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(167, 139, 250, 0.50);
  background: rgba(99, 102, 241, 0.08);
}

.file-info {
  padding: 7px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.file-name {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  color: rgba(238, 242, 255, 0.80);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.file-size {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  color: rgba(165, 180, 252, 0.40);
}

.empty-files {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.35);
}
.empty-files-icon { color: rgba(165, 180, 252, 0.15); }

/* ─── Scrollbars ─────────────────────────────────────── */
.content-area::-webkit-scrollbar,
.folder-tree::-webkit-scrollbar { width: 4px; }
.content-area::-webkit-scrollbar-track,
.folder-tree::-webkit-scrollbar-track { background: transparent; }
.content-area::-webkit-scrollbar-thumb,
.folder-tree::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}

/* ─── Action buttons ─────────────────────────────────── */
.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
  flex-shrink: 0;
}
.action-btn:hover {
  background: rgba(99, 102, 241, 0.12);
  color: #A5B4FC;
}
.action-btn--primary { color: rgba(99, 102, 241, 0.70); }
.action-btn--primary:hover {
  background: rgba(99, 102, 241, 0.18);
  color: #818CF8;
}

/* ─── Context menu ───────────────────────────────────── */
.ctx-menu {
  background: rgba(20, 17, 56, 0.97);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  padding: 4px;
  min-width: 160px;
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: 7px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.ctx-item:hover { background: rgba(99, 102, 241, 0.15); color: #EEF2FF; }
.ctx-item--danger { color: rgba(248, 113, 113, 0.70); }
.ctx-item--danger:hover { background: rgba(239, 68, 68, 0.12); color: #F87171; }
.ctx-divider { height: 1px; background: rgba(167, 139, 250, 0.10); margin: 4px 6px; }

/* ─── Mini dialog (rename / create) ─────────────────── */
.mini-dialog {
  width: 340px;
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
  padding: 14px 16px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.header-icon {
  width: 26px;
  height: 26px;
  border-radius: 7px;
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
  font-size: 0.95rem;
  color: #EEF2FF;
}
.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(165, 180, 252, 0.40);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.header-close:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }

.dialog-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.55);
  padding: 6px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover:not([disabled]) { color: rgba(165, 180, 252, 0.90); background: rgba(255,255,255,0.05); }
.btn-cancel[disabled] { opacity: 0.4; cursor: not-allowed; }

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 5px 18px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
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
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 13px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
}
</style>
