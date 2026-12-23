<template>
  <div class="actors-panel">
    <!-- Toolbar: search, folders, world, create -->
    <div class="ap-tools">
      <label class="ap-search">
        <q-icon name="mdi-magnify" size="16px" class="ap-search-icon" />
        <input
          v-model="search"
          type="search"
          :aria-label="$t('game.actorsPanel.searchLabel')"
          :placeholder="$t('game.actorsPanel.searchPlaceholder')"
        />
        <button v-if="search" type="button" class="ap-clear" :aria-label="$t('game.actorsPanel.clearSearch')" @click="search = ''">
          <q-icon name="mdi-close" size="14px" />
        </button>
      </label>
      <button type="button" class="ap-icon" :aria-label="$t('game.actorsPanel.tooltipNewFolder')" @click="openFolderForm(null, null)">
        <q-icon name="mdi-folder-plus-outline" size="18px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ $t('game.actorsPanel.tooltipNewFolder') }}</q-tooltip>
      </button>
      <button
        v-if="campaignStore.currentCampaignId"
        type="button"
        class="ap-icon"
        :aria-label="$t('game.actorsPanel.tooltipAddFromWorld')"
        @click="onAddFromWorld"
      >
        <q-icon name="mdi-account-multiple-plus-outline" size="18px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ $t('game.actorsPanel.tooltipAddFromWorld') }}</q-tooltip>
      </button>
      <button v-if="catalog" type="button" class="ap-icon" :aria-label="catalog.label[localeKey]" @click="onOpenCatalog">
        <q-icon :name="catalog.icon" size="18px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ catalog.label[localeKey] }}</q-tooltip>
      </button>
      <button type="button" class="ap-create" :aria-label="$t('game.actorsPanel.tooltipNewActor')" @click="onCreateCharacter(null)">
        <q-icon name="mdi-plus" size="16px" />{{ $t('game.actorsPanel.actorBtnLabel') }}
      </button>
    </div>

    <!-- Type filters, then folding all folders -->
    <div class="ap-filters">
      <div class="ap-types" role="group" :aria-label="$t('game.actorsPanel.filtersLabel')">
        <button type="button" class="ap-type" :aria-pressed="selectedType === null" @click="selectedType = null">{{ $t('game.actorsPanel.filterAll') }}</button>
        <button
          v-for="ty in usedTypes"
          :key="ty.id"
          type="button"
          class="ap-type"
          :aria-pressed="selectedType === ty.id"
          @click="selectedType = selectedType === ty.id ? null : ty.id"
        >{{ ty.name }}</button>
      </div>
      <button
        v-if="!isFiltering && characterStore.getFolders.length"
        type="button"
        class="ap-fold"
        :aria-label="anyOpen ? $t('game.actorsPanel.collapseAll') : $t('game.actorsPanel.expandAll')"
        @click="toggleAll"
      >
        <q-icon :name="anyOpen ? 'mdi-unfold-less-horizontal' : 'mdi-unfold-more-horizontal'" size="16px" />
        <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ anyOpen ? $t('game.actorsPanel.collapseAll') : $t('game.actorsPanel.expandAll') }}</q-tooltip>
      </button>
    </div>

    <!-- List -->
    <div class="ap-list" @dragover.prevent @drop="onDropToRoot">
      <div v-if="isFiltering && filteredCharacters.length === 0" class="ap-empty">
        <q-icon name="mdi-account-search-outline" size="26px" />
        <p class="ap-empty-title">{{ $t('game.actorsPanel.noResultTitle') }}</p>
        <p>{{ $t('game.actorsPanel.noResultSub') }}</p>
      </div>
      <div v-else-if="!isFiltering && characterStore.getCharacters.length === 0 && characterStore.getFolders.length === 0" class="ap-empty">
        <q-icon name="mdi-account-off-outline" size="26px" />
        <p class="ap-empty-title">{{ $t('game.actorsPanel.emptyTitle') }}</p>
        <p>{{ $t('game.actorsPanel.emptySub') }}</p>
      </div>

      <!-- Search or type filter: a flat list -->
      <template v-if="isFiltering">
        <ActorRow v-for="character in filteredCharacters" :key="character.id" :character="character" />
      </template>
      <!-- Otherwise: the folders, then the characters outside any folder -->
      <template v-else>
        <ActorFolderTree :parent-id="null" :depth="0" />
        <ActorRow v-for="character in rootCharacters" :key="character.id" :character="character" />
      </template>

      <p v-if="characterStore.getCharacters.length && mapStore.currentStage" class="ap-hint">{{ $t('game.actorsPanel.dropHint') }}</p>
    </div>

    <!-- Folder: new, sub-folder, rename -->
    <q-dialog v-model="folderFormOpen">
      <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="folderTitleId">
        <SeuilDialogHead
          :title="editingFolder ? $t('game.actorsPanel.folder.titleRename') : (folderFormParentId ? $t('game.actorsPanel.folder.titleNewSub') : $t('game.actorsPanel.folder.titleNew'))"
          :subtitle="folderFormParentName ? `${$t('game.actorsPanel.folder.parentLabel')} ${folderFormParentName}` : null"
          :icon="editingFolder ? 'mdi-pencil-outline' : 'mdi-folder-plus-outline'"
          :title-id="folderTitleId"
          @close="folderFormOpen = false"
        />
        <div class="seuil-dialog-body">
          <q-input
            v-model="folderFormName"
            :label="$t('game.actorsPanel.folder.nameLabel')"
            outlined dense dark
            autofocus
            @keyup.enter="submitFolderForm"
          />
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="folderFormOpen = false" />
          <q-btn
            unelevated no-caps
            class="seuil-dialog-ok"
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
import { useQuasar } from 'quasar';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import { useCollapsedFolders } from 'src/composables/ui/useCollapsedFolders';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import CharacterForm, { type CharacterCreated } from 'src/components/form/character/CharacterForm.vue';
import CharacterConfigDialog from 'src/components/form/character/CharacterConfigDialog.vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import ActorRow from 'src/components/game/actors/ActorRow.vue';
import ActorFolderTree from 'src/components/game/actors/ActorFolderTree.vue';
import AddWorldCharacterDialog from 'src/components/game/actors/AddWorldCharacterDialog.vue';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';

/** Actors panel of the game: the campaign's characters, in folders, to place on the map. */
const { t: $t } = useI18n();
const $q = useQuasar();

const search = ref('');
const selectedType = ref<string | null>(null);

const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mapStore = MapStore();

// Closed folders, remembered per campaign on this device (the panel is rebuilt each time it opens).
const { collapsed: collapsedFolders, prune } = useCollapsedFolders(() => campaignStore.currentCampaignId);

onMounted(async () => {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  await characterStore.fetchFolders(campaignId);
  if (characterStore.getFolders.length) prune(characterStore.getFolders.map((f) => f.id));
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

const rootCharacters = computed(() => characterStore.getCharacters.filter((c) => !c.folderId));

// ─── Folders ───────────────────────────────────────────
const anyOpen = computed(() => characterStore.getFolders.some((f) => !collapsedFolders.value.has(f.id)));
function toggleAll() {
  collapsedFolders.value = anyOpen.value ? new Set(characterStore.getFolders.map((f) => f.id)) : new Set();
}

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

// ─── Folder form ───────────────────────────────────────
const folderTitleId = `ap-folder-${Math.random().toString(36).slice(2, 8)}`;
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
  // Parent set by where it was asked ("New sub-folder"), never edited here.
  folderFormParentId.value = folder?.parentFolderId ?? parentId;
  folderFormOpen.value = true;
}

async function submitFolderForm() {
  const name = folderFormName.value.trim();
  if (!name || !campaignStore.currentCampaignId) return;
  try {
    folderFormLoading.value = true;
    if (editingFolder.value) {
      await characterStore.updateFolder({ ...editingFolder.value, name, parentFolderId: folderFormParentId.value });
    } else {
      await characterStore.createFolder(campaignStore.currentCampaignId, name, folderFormParentId.value);
      // The parent of a new sub-folder opens, so the new folder is seen.
      if (folderFormParentId.value && collapsedFolders.value.has(folderFormParentId.value)) {
        const next = new Set(collapsedFolders.value);
        next.delete(folderFormParentId.value);
        collapsedFolders.value = next;
      }
    }
    folderFormOpen.value = false;
  } finally {
    folderFormLoading.value = false;
  }
}

function onDeleteFolder(folder: CharacterFolderDto) {
  const hasSubfolders = characterStore.getFolders.some((f) => f.parentFolderId === folder.id);
  $q.dialog({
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

provide('actorFolderActions', { openFolderForm, onDeleteFolder, collapsedFolders, createCharacter: onCreateCharacter });

/** Catalog of ready-made characters of the campaign's game system (5E: SRD creatures). */
const catalog = computed(() => {
  const key = campaignStore.currentCampaign?.gameSystemKey;
  return (key && gameSystemRegistry.get(key)?.actorCatalog) || null;
});
const { locale } = useI18n();
const localeKey = computed(() => (locale.value === 'en' ? 'en' : 'fr'));
function onOpenCatalog() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId || !catalog.value) return;
  $q.dialog({ component: catalog.value.dialog, componentProps: { campaignId, folderId: null } });
}

/** Adds a character of another campaign of the world (the same one, never a copy). */
function onAddFromWorld() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  $q.dialog({ component: AddWorldCharacterDialog, componentProps: { campaignId } });
}

/** New character (in `folderId` when created from a folder); "Create and configure" opens its settings next. */
function onCreateCharacter(folderId: string | null) {
  // The folder (and the ones above it) opens, so the new character is seen.
  if (folderId) {
    const next = new Set(collapsedFolders.value);
    for (let id: string | null | undefined = folderId; id; id = characterStore.getFolders.find((f) => f.id === id)?.parentFolderId) next.delete(id);
    collapsedFolders.value = next;
  }
  $q.dialog({ component: CharacterForm, componentProps: { folderId } })
    .onOk((created: CharacterCreated) => {
      if (!created.configure) return;
      const character = characterStore.getCharacters.find((c) => c.id === created.character.id) ?? created.character;
      $q.dialog({ component: CharacterConfigDialog, componentProps: { character } });
    });
}
</script>

<style scoped>
.actors-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}

/* Toolbar */
.ap-tools { display: flex; align-items: center; gap: 6px; padding: 10px 12px 8px; flex-shrink: 0; }
.ap-search {
  flex: 1;
  min-width: 0;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  transition: border-color 0.12s;
}
.ap-search:focus-within { border-color: var(--gold); }
.ap-search-icon { color: var(--ink-muted); flex-shrink: 0; }
.ap-search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--ink); font: inherit; }
.ap-search input::placeholder { color: var(--ink-muted); }
.ap-search input::-webkit-search-cancel-button { display: none; }
.ap-clear { display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--ink-muted); cursor: pointer; }
.ap-clear:hover { color: var(--ink); }
.ap-icon, .ap-fold {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink-muted);
  cursor: pointer;
  transition: border-color 0.12s, color 0.12s, transform 80ms var(--sg-ease);
}
.ap-fold { width: 28px; height: 26px; border-color: transparent; background: none; }
.ap-icon:hover, .ap-fold:hover { color: var(--gold); border-color: var(--line); }
.ap-icon:active, .ap-fold:active { transform: scale(0.94); }
.ap-create {
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--gold-line);
  cursor: pointer;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.ap-create:hover { background: var(--gold-hover); }
.ap-create:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.ap-search:focus-within, .ap-icon:focus-visible, .ap-fold:focus-visible, .ap-create:focus-visible, .ap-type:focus-visible { outline: none; box-shadow: var(--sg-focus); }

/* Type filters + fold all */
.ap-filters { display: flex; align-items: flex-start; gap: 6px; padding: 0 12px 8px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.ap-types { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 4px; }
.ap-type {
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.6875rem;
  cursor: pointer;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.ap-type:hover { color: var(--ink); border-color: rgba(253, 200, 0, 0.35); }
.ap-type[aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: #111827; }

/* List */
.ap-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 6px 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
}
.ap-empty { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 36px 20px; text-align: center; color: var(--ink-muted); font-size: 0.75rem; }
.ap-empty p { margin: 0; }
.ap-empty .ap-empty-title { font-family: var(--font-display); font-size: 1.05rem; color: var(--ink); }
.ap-hint { margin: 10px 6px 0; padding: 10px; border: 1px dashed var(--line); border-radius: 6px; color: var(--ink-muted); font-size: 0.6875rem; text-align: center; }
</style>
