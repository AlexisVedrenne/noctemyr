<template>
  <div class="q-pa-md">
    <q-splitter v-model="split" :limits="[15, 85]" unit="%">
      <template #before>
        <div style="min-height: 50vh" class="q-pr-md column full-height media-left-pane">
          <div class="row items-center q-mb-sm">
            <q-input dense outlined v-model="filter" placeholder="Rechercher dossier" class="col" />
            <q-btn flat dense round icon="refresh" class="q-ml-sm" @click="$emit('refresh')" />
          </div>
          <q-tree
            :nodes="treeNodes"
            node-key="id"
            label-key="label"
            children-key="children"
            :filter="filter"
            v-model:selected="selectedFolderId"
            default-expand-all
            v-if="treeNodes.length"
          >
            <template #default-header="{ node }">
              <div class="row items-center no-wrap">
                <q-icon
                  :name="currentFolder?.name == node.label ? 'mdi-folder-open' : 'mdi-folder'"
                  class="q-mr-sm"
                  color="accent"
                />
                <div class="text-weight-medium">{{ node.label }}</div>
                <q-menu context-menu @before-show="selectFolder(node.id)">
                  <q-list dense>
                    <q-item clickable v-close-popup @click="onAddSubfolder(node.id)">
                      <q-item-section avatar><q-icon name="create_new_folder" /></q-item-section>
                      <q-item-section>Ajouter sous dossier</q-item-section>
                    </q-item>

                    <q-item clickable v-close-popup @click="openRenameDialog(node)">
                      <q-item-section avatar
                        ><q-icon name="drive_file_rename_outline"
                      /></q-item-section>
                      <q-item-section>Renommer</q-item-section>
                    </q-item>

                    <q-item clickable v-close-popup @click="onDeleteFolder()">
                      <q-item-section avatar><q-icon name="delete" /></q-item-section>
                      <q-item-section>Supprimer</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </div>
            </template>
          </q-tree>
          <div v-else class="text-grey q-mt-sm">Aucun dossier.</div>
        </div>
        <q-menu context-menu target=".media-left-pane">
          <q-list dense>
            <q-item clickable v-close-popup @click="onCreateFolderInCurrent()">
              <q-item-section avatar><q-icon name="create_new_folder" /></q-item-section>
              <q-item-section>Créer un dossier</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </template>

      <template #after>
        <div class="column full-height">
          <div class="row items-center justify-between q-mb-sm">
            <div class="row items-center q-gutter-xs q-ml-md">
              <q-breadcrumbs separator="/">
                <q-breadcrumbs-el
                  v-for="(crumb, idx) in breadcrumbs"
                  :key="crumb.id"
                  :label="crumb.name"
                  :class="{ 'text-primary': idx === breadcrumbs.length - 1 }"
                  @click="selectFolder(crumb.id)"
                />
              </q-breadcrumbs>
            </div>
            <div class="row q-gutter-sm">
              <q-btn
                dense
                flat
                icon="upload"
                :disable="!selectedFolderId"
                @click="emitUpload(selectedFolderId!)"
              >
                <q-tooltip :delay="500">
                  Charger un fichier dans le dossier courrant ({{ currentFolder?.name }})
                </q-tooltip>
              </q-btn>
            </div>
          </div>

          <q-separator />

          <div class="q-mt-md scroll q-ml-md">
            <!-- Subfolders grid -->
            <div v-if="currentFolder && currentFolder.subFolders?.length" class="q-mb-md">
              <div class="text-caption text-grey-7 q-mb-xs">Dossiers</div>
              <div class="row q-col-gutter-md">
                <div
                  class="col-12 col-sm-6 col-md-4 col-lg-3"
                  v-for="sf in currentFolder.subFolders"
                  :key="sf.id"
                >
                  <q-card class="folder-card cursor-pointer" @click="selectFolder(sf.id)">
                    <q-card-section class="row items-center">
                      <q-icon name="folder" size="28px" class="q-mr-sm" />
                      <div class="ellipsis">{{ sf.name }}</div>
                    </q-card-section>
                  </q-card>
                </div>
              </div>
            </div>

            <!-- Files grid -->
            <div>
              <div class="row items-center justify-between q-mb-xs">
                <div class="text-caption text-grey-7">Fichiers</div>
                <div class="row q-gutter-sm">
                  <q-input dense outlined v-model="fileFilter" placeholder="Rechercher fichier" />
                </div>
              </div>

              <div v-if="filteredFiles.length" class="row q-col-gutter-md">
                <div
                  class="col-12 col-sm-6 col-md-4 col-lg-3"
                  v-for="(f, index) in filteredFiles"
                  :key="index"
                >
                  <q-card class="file-card cursor-pointer" @click="selectFile(f.id)">
                    <q-img
                      :src="`${api.defaults.baseURL}/${props.baseFileUrl}/${f.id}?thumbnail=true`"
                      height="8rem"
                      class="bg-grey-2"
                    />
                    <q-card-section>
                      <div class="text-body2 ellipsis" :title="f.name">{{ f.name }}</div>
                      <div class="text-caption text-grey-7">{{ humanSize(f.size) }}</div>
                    </q-card-section>
                    <q-menu context-menu>
                      <q-list dense>
                        <q-item clickable v-close-popup @click="onDeleteFile(f)">
                          <q-item-section avatar><q-icon name="delete" /></q-item-section>
                          <q-item-section>Supprimer</q-item-section>
                        </q-item>
                      </q-list>
                    </q-menu>
                  </q-card>
                </div>
              </div>
              <div v-else class="text-grey">Aucun fichier.</div>
            </div>
          </div>
        </div>
      </template>
    </q-splitter>
    <!-- hidden input used for uploads -->
    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      style="display: none"
      @change="onFileSelected"
    />
    <q-dialog v-model="renameDialog.open">
      <q-card style="min-width: 300px">
        <q-form @submit="confirmRename">
          <q-card-section class="text-h6">Renommer le dossier</q-card-section>
          <q-card-section>
            <q-input v-model="renameDialog.newName" label="Nouveau nom" dense autofocus />
          </q-card-section>
          <q-card-actions align="right">
            <q-btn no-caps flat label="Annuler" v-close-popup :disable="isRenaming" />
            <q-btn no-caps color="primary" label="Valider" :loading="isRenaming" type="submit" />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
    <q-dialog v-model="createFolderModal.open">
      <q-card style="min-width: 300px">
        <q-form @submit="confirmCreated">
          <q-card-section class="text-h6">Créer un dossier</q-card-section>
          <q-card-section>
            <q-input v-model="createFolderModal.name" label="Nom" autofocus />
          </q-card-section>
          <q-card-actions align="right">
            <q-btn no-caps flat label="Annuler" v-close-popup :disable="isCreating" />
            <q-btn no-caps color="primary" label="Créer" :loading="isCreating" type="submit" />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { MediaStore } from 'src/stores/media';
import { api } from 'src/boot/axios';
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

const mediaStore = MediaStore();

// === Props et Emits ===
const props = defineProps<{
  modelValue: MediaFolder[];
  creatFolder: CreatingFolder;
  baseFileUrl: string;
}>();

const emit = defineEmits<{
  (e: 'update:selectedFolder', id: string): void;
  (e: 'create-folder', payload: { parentId: string | null; currentFolderId: string | null }): void;
  (e: 'refresh'): void;
  (e: 'upload', payload: { folderId: string }): void;
  (e: 'select:file', id: string): void;
}>();

// === State ===
const split = ref(25);
const filter = ref('');
const fileFilter = ref('');
const selectedFolderId = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const uploadTargetFolderId = ref<string | null>(null);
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

// === Computed ===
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

// === Methods ===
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

async function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  if (!files.length || !uploadTargetFolderId.value) {
    if (input) input.value = '';
    return;
  }
  const imageFiles = files.filter(
    (f) => f.type?.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp|svg)$/i.test(f.name),
  );
  if (!imageFiles.length) {
    notify.errorNotify('Veuillez séléctionner une ou plusieurs images.');
    input.value = '';
    return;
  }
  try {
    loading.showLoading('Importation des images');
    for (const file of imageFiles) {
      const form = new FormData();
      form.append('file', file);
      form.append('folderId', uploadTargetFolderId.value);
      await mediaStore.upload(form);
    }
    emit('refresh');
  } finally {
    uploadTargetFolderId.value = null;
    input.value = '';
    loading.hideLoading();
  }
}

function onDeleteFolder() {
  dialog.showDialog(
    'Attention',
    `Vous êtes sur de vouloir supprimer le dossier '${currentFolder.value?.name}'`,
    'Confirmer et supprimer',
    async () => {
      try {
        loading.showLoading('Suppression du dossier');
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
    'Attention',
    `Vous êtes sur de vouloir supprimer le fichier '${file.name}'`,
    'Confirmer et supprimer',
    async () => {
      try {
        loading.showLoading('Suppression du fichier');
        await mediaStore.deleteFile(file.id);
        emit('refresh');
      } finally {
        loading.hideLoading();
      }
    },
  );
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

// === Lifecycle ===
onMounted(() => {
  if (!selectedFolderId.value && props.modelValue?.length) {
    selectedFolderId.value = props.modelValue[0]?.id || null;
  }
});

// Keep selection valid when folders change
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
.folder-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.file-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
