<template>
  <div class="actors-panel">

    <!-- Toolbar -->
    <div class="panel-toolbar">
      <div class="search-wrapper">
        <q-icon name="mdi-magnify" size="16px" class="search-icon" />
        <input
          v-model="search"
          class="search-input"
          type="search"
          :aria-label="$t('game.actorsPanel.searchLabel')"
          :placeholder="$t('game.actorsPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="search-clear" :aria-label="$t('game.actorsPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </div>
      <button type="button" class="btn-folder" :aria-label="$t('game.actorsPanel.tooltipNewFolder')" @click="openFolderForm(null, null)">
        <q-icon name="mdi-folder-plus-outline" size="16px" />
        <q-tooltip>{{ $t('game.actorsPanel.tooltipNewFolder') }}</q-tooltip>
      </button>
      <button
        v-if="campaignStore.currentCampaignId"
        type="button"
        class="btn-world"
        :aria-label="$t('game.actorsPanel.tooltipAddFromWorld')"
        @click="onAddFromWorld"
      >
        <q-icon name="mdi-account-multiple-plus-outline" size="16px" />
        <q-tooltip>{{ $t('game.actorsPanel.tooltipAddFromWorld') }}</q-tooltip>
      </button>
      <button type="button" class="btn-create" :aria-label="$t('game.actorsPanel.tooltipNewActor')" @click="onCreateCharacter">
        <q-icon name="mdi-plus" size="16px" />
        <span>{{ $t('game.actorsPanel.actorBtnLabel') }}</span>
        <q-tooltip>{{ $t('game.actorsPanel.tooltipNewActor') }}</q-tooltip>
      </button>
    </div>

    <!-- Filtres type -->
    <div class="type-filters" role="group" :aria-label="$t('game.actorsPanel.filtersLabel')">
      <button
        type="button"
        class="type-chip"
        :class="{ 'type-chip--active': selectedType === null }"
        :aria-pressed="selectedType === null"
        @click="selectedType = null"
      >{{ $t('game.actorsPanel.filterAll') }}</button>
      <button
        v-for="t in usedTypes"
        :key="t.id"
        type="button"
        class="type-chip"
        :class="{ 'type-chip--active': selectedType === t.id }"
        :aria-pressed="selectedType === t.id"
        @click="selectedType = selectedType === t.id ? null : t.id"
      >{{ t.name }}</button>
    </div>

    <div class="section-divider" />

    <!-- Liste -->
    <div
      class="actors-list"
      @dragover.prevent
      @drop="onDropToRoot"
    >

      <div
        v-if="isFiltering && filteredCharacters.length === 0"
        class="empty-state"
      >
        <q-icon name="mdi-account-search-outline" size="28px" class="empty-icon" />
        <div class="empty-text">{{ $t('game.actorsPanel.noResultTitle') }}</div>
        <div class="empty-sub">{{ $t('game.actorsPanel.noResultSub') }}</div>
      </div>
      <div
        v-else-if="!isFiltering && characterStore.getCharacters.length === 0 && characterStore.getFolders.length === 0"
        class="empty-state"
      >
        <q-icon name="mdi-account-off-outline" size="28px" class="empty-icon" />
        <div class="empty-text">{{ $t('game.actorsPanel.emptyTitle') }}</div>
        <div class="empty-sub">{{ $t('game.actorsPanel.emptySub') }}</div>
      </div>

      <!-- Filtre actif → liste plate -->
      <template v-if="isFiltering">
        <ActorRow
          v-for="character in filteredCharacters"
          :key="character.id"
          :character="character"
        />
      </template>

      <!-- Sinon → arbre de dossiers + personnages racine -->
      <template v-else>
        <ActorFolderTree :parent-id="null" :depth="0" />
        <ActorRow
          v-for="character in rootCharacters"
          :key="character.id"
          :character="character"
        />
      </template>

    </div>

    <!-- Mini-form dossier -->
    <q-dialog v-model="folderFormOpen">
      <div class="folder-form">
        <div class="folder-form-title">
          <q-icon :name="editingFolder ? 'mdi-pencil-outline' : 'mdi-folder-plus-outline'" size="16px" />
          {{ editingFolder ? $t('game.actorsPanel.folder.titleRename') : (folderFormParentId ? $t('game.actorsPanel.folder.titleNewSub') : $t('game.actorsPanel.folder.titleNew')) }}
        </div>
        <div v-if="folderFormParentName" class="folder-form-parent">
          <q-icon name="mdi-folder-outline" size="13px" />
          {{ $t('game.actorsPanel.folder.parentLabel') }} {{ folderFormParentName }}
        </div>
        <q-input
          v-model="folderFormName"
          :label="$t('game.actorsPanel.folder.nameLabel')"
          outlined dense dark color="primary"
          autofocus
          class="dialog-input"
          @keyup.enter="submitFolderForm"
        />
        <div class="folder-form-actions">
          <button class="btn-cancel-sm" @click="folderFormOpen = false">{{ $t('common.cancel') }}</button>
          <q-btn
            unelevated no-caps dense
            color="primary"
            :label="editingFolder ? $t('common.save') : $t('game.actorsPanel.folder.createBtn')"
            :disable="!folderFormName.trim()"
            :loading="folderFormLoading"
            @click="submitFolderForm"
          />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, provide } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterStore } from 'src/stores/character';

import { CampaignStore } from 'src/stores/campaign';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import { Dialog } from 'quasar';
import dialog from 'src/plugin/dialog';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import CharacterForm from 'src/components/form/character/CharacterForm.vue';
import ActorRow from 'src/components/game/ActorRow.vue';
import ActorFolderTree from 'src/components/game/ActorFolderTree.vue';
import AddWorldCharacterDialog from 'src/components/game/AddWorldCharacterDialog.vue';

const { t: $t } = useI18n();

const search = ref('');
const selectedType = ref<string | null>(null);

const characterStore = CharacterStore();
const campaignStore = CampaignStore();

onMounted(() => {
  if (campaignStore.currentCampaignId) {
    void characterStore.fetchFolders(campaignStore.currentCampaignId);
  }
});

// Filters: the types the listed characters use (a shared character may carry another GM's type).
const usedTypes = computed(() => {
  const byId = new Map<string, { id: string; name: string | null }>();
  for (const c of characterStore.getCharacters) if (c.type) byId.set(c.type.id, c.type);
  return [...byId.values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
});

const isFiltering = computed(() => search.value.trim().length > 0 || selectedType.value !== null);

const filteredCharacters = computed(() => {
  let list = characterStore.getCharacters;
  const s = search.value.trim().toLowerCase();
  if (s) list = list.filter((c) => c.name?.toLowerCase().includes(s) || c.owner?.pseudo?.toLowerCase().includes(s));
  if (selectedType.value) list = list.filter((c) => c.type?.id === selectedType.value);
  return list;
});

const rootCharacters = computed(() =>
  characterStore.getCharacters.filter((c) => !c.folderId),
);

// ─── Dossiers ──────────────────────────────────────────
const collapsedFolders = ref<Set<string>>(new Set());

function onDropToRoot(e: DragEvent) {
  const raw = e.dataTransfer?.getData('application/x-noctaris-character');
  if (!raw) return;
  let id: string;
  try {
    ({ id } = JSON.parse(raw) as { id: string });
  } catch {
    return;
  }
  const character = characterStore.getCharacters.find((c) => c.id === id);
  const campaignId = campaignStore.currentCampaignId;
  if (!character?.folderId || !campaignId) return;
  void characterStore.moveToFolder(character, null, campaignId);
}

// ─── Mini-form dossier ─────────────────────────────────
const folderFormOpen = ref(false);
const folderFormLoading = ref(false);
const folderFormName = ref('');
const folderFormParentId = ref<string | null>(null);
const editingFolder = ref<CharacterFolderDto | null>(null);

const folderFormParentName = computed(() => {
  if (!folderFormParentId.value || editingFolder.value) return null;
  return characterStore.getFolders.find((f) => f.id === folderFormParentId.value)?.name ?? null;
});

function openFolderForm(folder: CharacterFolderDto | null, parentId: string | null) {
  editingFolder.value = folder;
  folderFormName.value = folder?.name ?? '';
  // Parent fixé par le contexte (clic droit "Nouveau sous-dossier") — jamais éditable
  folderFormParentId.value = folder?.parentFolderId ?? parentId;
  folderFormOpen.value = true;
}

async function submitFolderForm() {
  const name = folderFormName.value.trim();
  if (!name || !campaignStore.currentCampaignId) return;
  try {
    folderFormLoading.value = true;
    if (editingFolder.value) {
      await characterStore.updateFolder({
        ...editingFolder.value,
        name,
        parentFolderId: folderFormParentId.value,
      });
    } else {
      await characterStore.createFolder(campaignStore.currentCampaignId, name, folderFormParentId.value);
    }
    folderFormOpen.value = false;
  } finally {
    folderFormLoading.value = false;
  }
}

function onDeleteFolder(folder: CharacterFolderDto) {
  const hasSubfolders = characterStore.getFolders.some((f) => f.parentFolderId === folder.id);
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: $t('game.actorsPanel.folder.deleteTitle'),
      message: $t('game.actorsPanel.folder.deleteMsg', { name: folder.name }),
      confirmLabel: $t('game.actorsPanel.folder.deleteBtn'),
      consequences: hasSubfolders ? [$t('game.actorsPanel.folder.deleteSubfolders')] : [],
    },
  }).onOk(() => {
    void characterStore.deleteFolder(folder.id, campaignStore.currentCampaignId as string);
  });
}

provide('actorFolderActions', {
  openFolderForm,
  onDeleteFolder,
  collapsedFolders,
});

/** Adds a character of another campaign of the world (the same one, never a copy). */
function onAddFromWorld() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  Dialog.create({ component: AddWorldCharacterDialog, componentProps: { campaignId } });
}

function onCreateCharacter() {
  dialog.showDialogComponent(CharacterForm, async () => {
    if (campaignStore.currentCampaignId) {
      await characterStore.fetchAllByCampaign(campaignStore.currentCampaignId);
    }
  });
}
</script>

<style scoped>
/* ─── Panel ──────────────────────────────────────────── */
.actors-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* ─── Toolbar ────────────────────────────────────────── */
.panel-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 12px 10px;
}

.search-wrapper {
  flex: 1;
  min-width: 0; /* shrinks first: the buttons beside it never get pushed out */
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 8px;
  padding: 6px 10px;
  transition: border-color 150ms;
}
.search-wrapper:focus-within {
  border-color: rgba(99, 102, 241, 0.55);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}
.search-icon { color: rgba(165, 180, 252, 0.45); flex-shrink: 0; }
.search-input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #EEF2FF;
  min-width: 0;
}
.search-input::placeholder { color: rgba(199, 210, 254, 0.60); }
.search-clear {
  background: none;
  border: none;
  cursor: pointer;
  color: #A5B4FC;
  display: flex;
  align-items: center;
  padding: 0;
  transition: color 120ms;
}
.search-clear:hover { color: rgba(165, 180, 252, 0.80); }

.btn-create {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 10px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
  transition: box-shadow 150ms, transform 150ms;
  white-space: nowrap;
}
.btn-create:hover {
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.50);
  transform: translateY(-1px);
}

.btn-folder,
.btn-world {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(99, 102, 241, 0.12);
  color: #A5B4FC;
  border: 1px solid rgba(167, 139, 250, 0.25);
  border-radius: 8px;
  padding: 6px 8px;
  cursor: pointer;
  transition: background 150ms, color 150ms;
}
.btn-folder:hover,
.btn-world:hover { background: rgba(99, 102, 241, 0.22); color: #C7D2FE; }

/* ─── Type filters ───────────────────────────────────── */
.type-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 0 12px 10px;
}

.type-chip {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: transparent;
  color: #A5B4FC;
  cursor: pointer;
  transition: background 120ms, border-color 120ms, color 120ms;
}
.type-chip:hover {
  background: rgba(99, 102, 241, 0.10);
  color: #C7D2FE;
  border-color: rgba(167, 139, 250, 0.30);
}
.type-chip--active {
  background: rgba(99, 102, 241, 0.18);
  border-color: rgba(99, 102, 241, 0.50);
  color: #C7D2FE;
}

/* ─── Divider ────────────────────────────────────────── */
.section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
}

/* ─── Actors list ────────────────────────────────────── */
.actors-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px 0 8px;
}

.actors-list::-webkit-scrollbar { width: 4px; }
.actors-list::-webkit-scrollbar-track { background: transparent; }
.actors-list::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}

/* ─── Empty state ────────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 20px;
  text-align: center;
}
.empty-icon { color: rgba(165, 180, 252, 0.45); }
.empty-text {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: rgba(238, 242, 255, 0.85);
}
.empty-sub {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(199, 210, 254, 0.75);
}

/* ─── Mini-form dossier ──────────────────────────────── */
.folder-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 320px;
  max-width: 92vw;
  padding: 16px;
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 14px;
  color: #EEF2FF;
}
.folder-form-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'Gloock', serif;
  font-size: 14px;
}
.folder-form-parent {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.60);
}
.folder-form-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}
.btn-cancel-sm {
  background: none;
  border: none;
  color: rgba(165, 180, 252, 0.60);
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  cursor: pointer;
}
.btn-cancel-sm:hover { color: #EEF2FF; }
</style>
