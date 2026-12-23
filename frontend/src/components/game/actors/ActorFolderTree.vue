<template>
  <q-expansion-item
    v-for="folder in folders"
    :key="folder.id"
    :model-value="isOpen(folder.id)"
    dense
    header-style="padding: 0; min-height: 0"
    expand-icon-class="hidden"
    class="af-item"
    @update:model-value="setOpen(folder.id, $event)"
  >
    <template #header>
      <div
        class="af-head"
        :class="{ 'af-head--drop': dragOverFolder === folder.id }"
        :style="{ paddingLeft: `${8 + depth * 14}px` }"
        @dragover.prevent="dragOverFolder = folder.id"
        @dragleave="dragOverFolder === folder.id && (dragOverFolder = null)"
        @drop.stop="onDropToFolder($event, folder.id)"
      >
        <q-icon name="mdi-chevron-down" size="16px" class="af-chevron" :class="{ 'af-chevron--closed': !isOpen(folder.id) }" />
        <q-icon :name="isOpen(folder.id) ? 'mdi-folder-open-outline' : 'mdi-folder-outline'" size="16px" class="af-icon" />
        <span class="af-name">{{ folder.name }}</span>
        <span class="af-count">{{ countOf(folder.id) }}</span>
        <button
          type="button"
          class="af-more"
          :aria-label="t('game.actorFolderTree.actions', { name: folder.name })"
          @click.stop
          @keydown.enter.stop
          @keydown.space.stop
        >
          <q-icon name="mdi-dots-horizontal" size="16px" />
          <q-menu class="sg-pop" anchor="bottom right" self="top right" :offset="[0, 4]">
            <q-list dense style="min-width: 200px">
              <q-item v-close-popup clickable @click="actions.createCharacter(folder.id)">
                <q-item-section avatar><q-icon name="mdi-account-plus-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.actorFolderTree.newCharacter') }}</q-item-section>
              </q-item>
              <q-item v-close-popup clickable @click="actions.openFolderForm(null, folder.id)">
                <q-item-section avatar><q-icon name="mdi-folder-plus-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.actorFolderTree.newSubfolder') }}</q-item-section>
              </q-item>
              <q-item v-close-popup clickable @click="actions.openFolderForm(folder, null)">
                <q-item-section avatar><q-icon name="mdi-pencil-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.actorFolderTree.rename') }}</q-item-section>
              </q-item>
              <q-separator />
              <q-item v-close-popup clickable class="sg-danger" @click="actions.onDeleteFolder(folder)">
                <q-item-section avatar><q-icon name="mdi-delete-outline" size="16px" /></q-item-section>
                <q-item-section>{{ t('game.actorFolderTree.deleteFolder') }}</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </button>
        <q-menu context-menu class="sg-pop">
          <q-list dense style="min-width: 200px">
            <q-item v-close-popup clickable @click="actions.createCharacter(folder.id)">
              <q-item-section avatar><q-icon name="mdi-account-plus-outline" size="16px" /></q-item-section>
              <q-item-section>{{ t('game.actorFolderTree.newCharacter') }}</q-item-section>
            </q-item>
            <q-item v-close-popup clickable @click="actions.openFolderForm(null, folder.id)">
              <q-item-section avatar><q-icon name="mdi-folder-plus-outline" size="16px" /></q-item-section>
              <q-item-section>{{ t('game.actorFolderTree.newSubfolder') }}</q-item-section>
            </q-item>
            <q-item v-close-popup clickable @click="actions.openFolderForm(folder, null)">
              <q-item-section avatar><q-icon name="mdi-pencil-outline" size="16px" /></q-item-section>
              <q-item-section>{{ t('game.actorFolderTree.rename') }}</q-item-section>
            </q-item>
            <q-separator />
            <q-item v-close-popup clickable class="sg-danger" @click="actions.onDeleteFolder(folder)">
              <q-item-section avatar><q-icon name="mdi-delete-outline" size="16px" /></q-item-section>
              <q-item-section>{{ t('game.actorFolderTree.deleteFolder') }}</q-item-section>
            </q-item>
          </q-list>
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
import ActorRow from 'src/components/game/actors/ActorRow.vue';

export interface ActorFolderActions {
  openFolderForm: (folder: CharacterFolderDto | null, parentId: string | null) => void;
  onDeleteFolder: (folder: CharacterFolderDto) => void;
  /** New character created straight into this folder. */
  createCharacter: (folderId: string | null) => void;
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
.af-head {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding-right: 4px;
  border: 1px dashed transparent;
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
  transition: background 0.12s;
}
.af-head:hover { background: var(--night-2); }
.af-head--drop { background: rgba(253, 200, 0, 0.08); border-color: var(--gold); }
.af-chevron { color: var(--ink-muted); flex-shrink: 0; transition: transform 0.18s var(--sg-ease); }
.af-chevron--closed { transform: rotate(-90deg); }
.af-icon { color: var(--gold); flex-shrink: 0; }
.af-name { flex: 1; min-width: 0; font-family: var(--font-display); font-size: 1rem; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.af-count { flex-shrink: 0; padding: 0 6px; border: 1px solid var(--line-soft); border-radius: 99px; font-size: 0.625rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.af-more {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, background 0.12s, color 0.12s;
}
.af-head:hover .af-more, .af-more:focus-visible, .af-more[aria-expanded='true'] { opacity: 1; }
.af-more:hover { background: var(--night-1); color: var(--ink); }
.af-more:focus-visible { outline: none; box-shadow: var(--sg-focus); }
/* Keyboard focus on the folder line (Quasar's header) */
.af-item :deep(.q-item:focus-visible) { outline: none; box-shadow: var(--sg-focus); border-radius: 6px; }
.af-item :deep(.q-focus-helper) { display: none; }
@media (hover: none) { .af-more { opacity: 1; } }
</style>
