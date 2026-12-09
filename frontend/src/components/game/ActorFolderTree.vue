<template>
  <q-expansion-item
    v-for="folder in folders"
    :key="folder.id"
    :model-value="isOpen(folder.id)"
    dense
    header-style="padding: 0; min-height: 0"
    expand-icon-class="hidden"
    @update:model-value="setOpen(folder.id, $event)"
  >
    <template #header>
      <div
        class="folder-header"
        :class="{ 'folder-header--dragover': dragOverFolder === folder.id }"
        :style="{ paddingLeft: `${12 + depth * 14}px` }"
        @dragover.prevent="dragOverFolder = folder.id"
        @dragleave="dragOverFolder === folder.id && (dragOverFolder = null)"
        @drop.stop="onDropToFolder($event, folder.id)"
      >
        <q-icon
          :name="isOpen(folder.id) ? 'mdi-folder-open' : 'mdi-folder'"
          size="15px"
          class="folder-icon"
        />
        <span class="folder-name">{{ folder.name }}</span>
        <span class="folder-count">{{ countOf(folder.id) }}</span>
        <button
          type="button"
          class="folder-more"
          :aria-label="t('game.actorFolderTree.actions', { name: folder.name })"
          @click.stop
          @keydown.enter.stop
          @keydown.space.stop
        >
          <q-icon name="mdi-dots-horizontal" size="15px" />
          <q-menu>
            <div class="ctx-menu">
              <button v-close-popup type="button" class="ctx-item" @click="actions.openFolderForm(null, folder.id)">
                <q-icon name="mdi-folder-plus-outline" size="14px" />
                {{ t('game.actorFolderTree.newSubfolder') }}
              </button>
              <button v-close-popup type="button" class="ctx-item" @click="actions.openFolderForm(folder, null)">
                <q-icon name="mdi-pencil-outline" size="14px" />
                {{ t('game.actorFolderTree.rename') }}
              </button>
              <div class="ctx-divider" />
              <button v-close-popup type="button" class="ctx-item ctx-item--danger" @click="actions.onDeleteFolder(folder)">
                <q-icon name="mdi-delete-outline" size="14px" />
                {{ t('game.actorFolderTree.deleteFolder') }}
              </button>
            </div>
          </q-menu>
        </button>
        <q-icon
          name="mdi-chevron-down"
          size="14px"
          class="folder-chevron"
          :class="{ 'folder-chevron--closed': !isOpen(folder.id) }"
        />
        <q-menu context-menu>
          <div class="ctx-menu">
            <button v-close-popup type="button" class="ctx-item" @click="actions.openFolderForm(null, folder.id)">
              <q-icon name="mdi-folder-plus-outline" size="14px" />
              {{ t('game.actorFolderTree.newSubfolder') }}
            </button>
            <button v-close-popup type="button" class="ctx-item" @click="actions.openFolderForm(folder, null)">
              <q-icon name="mdi-pencil-outline" size="14px" />
              {{ t('game.actorFolderTree.rename') }}
            </button>
            <div class="ctx-divider" />
            <button v-close-popup type="button" class="ctx-item ctx-item--danger" @click="actions.onDeleteFolder(folder)">
              <q-icon name="mdi-delete-outline" size="14px" />
              {{ t('game.actorFolderTree.deleteFolder') }}
            </button>
          </div>
        </q-menu>
      </div>
    </template>

    <ActorFolderTree :parent-id="folder.id" :depth="depth + 1" />
    <ActorRow
      v-for="c in charsOf(folder.id)"
      :key="c.id"
      :character="c"
      :depth="depth + 1"
    />
  </q-expansion-item>
</template>

<script setup lang="ts">
import { ref, computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import ActorRow from 'src/components/game/ActorRow.vue';

export interface ActorFolderActions {
  openFolderForm: (folder: CharacterFolderDto | null, parentId: string | null) => void;
  onDeleteFolder: (folder: CharacterFolderDto) => void;
  collapsedFolders: { value: Set<string> };
}

const props = withDefaults(defineProps<{ parentId?: string | null; depth?: number }>(), {
  parentId: null,
  depth: 0,
});

const characterStore = CharacterStore();
const campaignStore = CampaignStore();

const { t } = useI18n();

const actions = inject<ActorFolderActions>('actorFolderActions')!;

const dragOverFolder = ref<string | null>(null);

const folders = computed(() =>
  characterStore.getFolders
    .filter((f) => (f.parentFolderId ?? null) === (props.parentId ?? null))
    .sort((a, b) => a.name.localeCompare(b.name)),
);

function isOpen(folderId: string): boolean {
  return !actions.collapsedFolders.value.has(folderId);
}

function setOpen(folderId: string, open: boolean) {
  const next = new Set(actions.collapsedFolders.value);
  if (open) next.delete(folderId);
  else next.add(folderId);
  actions.collapsedFolders.value = next;
}

function charsOf(folderId: string): CharacterDto[] {
  return characterStore.getCharacters.filter((c) => c.folderId === folderId);
}

function countOf(folderId: string): number {
  let n = charsOf(folderId).length;
  for (const sub of characterStore.getFolders.filter((f) => f.parentFolderId === folderId)) {
    n += countOf(sub.id);
  }
  return n;
}

function onDropToFolder(e: DragEvent, folderId: string) {
  dragOverFolder.value = null;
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
  if (!character || !campaignId || (character.folderId ?? null) === folderId) return;
  void characterStore.moveToFolder(character, folderId, campaignId);
}
</script>

<style scoped>
.folder-header {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px 6px 12px;
  cursor: pointer;
  user-select: none;
  transition: background 120ms;
  border: 1px dashed transparent;
}
.folder-header:hover { background: rgba(99, 102, 241, 0.08); }
.folder-header--dragover {
  background: rgba(99, 102, 241, 0.16);
  border-color: rgba(99, 102, 241, 0.55);
}
.folder-icon { color: #A78BFA; flex-shrink: 0; }
.folder-name {
  flex: 1;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  color: rgba(238, 242, 255, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.folder-count {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.55);
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(167, 139, 250, 0.15);
  border-radius: 8px;
  padding: 0 6px;
  flex-shrink: 0;
}
.folder-more {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #A5B4FC;
  cursor: pointer;
  flex-shrink: 0;
}
.folder-more:hover { background: rgba(99, 102, 241, 0.18); color: #C7D2FE; }
.folder-more:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 1px; }
.folder-chevron {
  color: rgba(165, 180, 252, 0.40);
  flex-shrink: 0;
  transition: transform 200ms ease;
}
.folder-chevron--closed { transform: rotate(-90deg); }

.ctx-menu {
  background: rgba(20, 17, 56, 0.95);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  padding: 4px;
  min-width: 180px;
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
</style>
