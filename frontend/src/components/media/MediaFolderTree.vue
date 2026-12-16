<template>
  <div class="left-pane">
    <div class="left-toolbar">
      <label class="mini-search">
        <q-icon name="mdi-magnify" size="16px" />
        <input v-model="filter" type="search" :placeholder="t('media.explorer.search')" :aria-label="t('media.explorer.search')" />
      </label>
      <button type="button" class="action-btn" :aria-label="t('media.explorer.refresh')" @click="emit('refresh')">
        <q-icon name="mdi-refresh" size="16px" />
        <q-tooltip class="mt-pop">{{ t('media.explorer.refresh') }}</q-tooltip>
      </button>
      <button type="button" class="action-btn action-btn--primary" :aria-label="t('media.explorer.newFolder')" @click="emit('create-root')">
        <q-icon name="mdi-folder-plus-outline" size="16px" />
        <q-tooltip class="mt-pop">{{ t('media.explorer.newFolder') }}</q-tooltip>
      </button>
    </div>

    <q-tree
      v-if="treeNodes.length"
      v-model:selected="selected"
      v-model:expanded="expanded"
      :nodes="treeNodes"
      node-key="id"
      label-key="label"
      children-key="children"
      :filter="filter"
      dark
      no-selection-unset
      class="folder-tree"
    >
      <template #default-header="{ node }">
        <div class="tree-node">
          <q-icon :name="selected === node.id ? 'mdi-folder-open' : 'mdi-folder-outline'" size="16px" class="tree-node-icon" />
          <span class="tree-node-label">{{ node.label }}</span>
          <span v-if="node.count" class="tree-node-count">{{ node.count }}</span>
          <!-- Same actions as the right-click menu, reachable without it -->
          <button
            type="button"
            class="tree-node-actions"
            :aria-label="t('media.explorer.folderActions', { name: node.label })"
            @click.stop
          >
            <q-icon name="mdi-dots-horizontal" size="16px" />
            <q-menu class="media-menu" @before-show="selected = node.id">
<div class="media-menu-list">
                <button v-close-popup type="button" class="media-menu-item" @click="onAddSubfolder(node.id)">
                  <q-icon name="mdi-folder-plus-outline" size="16px" />{{ t('media.explorer.subFolder') }}
                </button>
                <button v-close-popup type="button" class="media-menu-item" @click="emit('rename', { id: node.id, name: node.label })">
                  <q-icon name="mdi-pencil-outline" size="16px" />{{ t('media.explorer.rename') }}
                </button>
                <div class="media-menu-divider" />
                <button v-close-popup type="button" class="media-menu-item media-menu-item--danger" @click="emit('delete', { id: node.id, name: node.label })">
                  <q-icon name="mdi-delete-outline" size="16px" />{{ t('media.explorer.delete') }}
                </button>
              </div>
            </q-menu>
          </button>
          <q-menu context-menu class="media-menu" @before-show="selected = node.id">
<div class="media-menu-list">
              <button v-close-popup type="button" class="media-menu-item" @click="onAddSubfolder(node.id)">
                <q-icon name="mdi-folder-plus-outline" size="16px" />{{ t('media.explorer.subFolder') }}
              </button>
              <button v-close-popup type="button" class="media-menu-item" @click="emit('rename', { id: node.id, name: node.label })">
                <q-icon name="mdi-pencil-outline" size="16px" />{{ t('media.explorer.rename') }}
              </button>
              <div class="media-menu-divider" />
              <button v-close-popup type="button" class="media-menu-item media-menu-item--danger" @click="emit('delete', { id: node.id, name: node.label })">
                <q-icon name="mdi-delete-outline" size="16px" />{{ t('media.explorer.delete') }}
              </button>
            </div>
          </q-menu>
        </div>
      </template>
    </q-tree>

    <div v-else class="empty-tree">
      <q-icon name="mdi-folder-outline" size="28px" class="empty-tree-icon" />
      <span>{{ t('media.explorer.noFolder') }}</span>
      <span class="empty-tree-hint">{{ t('media.explorer.noFolderHint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MediaFolder } from './mediaTypes';

/** Left pane of the media explorer: searchable folder tree, a menu per folder ("…" or right click). */
const props = defineProps<{ folders: MediaFolder[] }>();
const selected = defineModel<string | null>('selected', { required: true });
const emit = defineEmits<{
  refresh: [];
  'create-root': [];
  'add-subfolder': [parentId: string];
  rename: [folder: { id: string; name: string }];
  delete: [folder: { id: string; name: string }];
}>();

const { t } = useI18n();

interface TreeNode {
  id: string;
  label: string;
  count: number;
  children?: TreeNode[];
}

const filter = ref('');

const treeNodes = computed<TreeNode[]>(() => {
  const toNode = (f: MediaFolder): TreeNode => ({
    id: f.id,
    label: f.name,
    count: f.files?.length ?? 0,
    children: (f.subFolders || []).map(toNode),
  });
  return (props.folders || []).map(toNode);
});

// A folder opens the first time it has children (so the tree starts fully expanded and new
// branches show up); one the user collapsed stays collapsed, unless a subfolder is created in it.
const expanded = ref<string[]>([]);
const autoExpanded = new Set<string>();
let pendingExpand: string | null = null;

function expand(id: string) {
  // New array: q-tree does not see in-place pushes.
  if (!expanded.value.includes(id)) expanded.value = [...expanded.value, id];
}

watch(
  treeNodes,
  (nodes) => {
    const walk = (list: TreeNode[]) => list.forEach((n) => {
      if (!n.children?.length) return;
      if (!autoExpanded.has(n.id)) {
        autoExpanded.add(n.id);
        expand(n.id);
      }
      walk(n.children);
    });
    walk(nodes);
    if (pendingExpand) {
      expand(pendingExpand);
      pendingExpand = null;
    }
  },
  { immediate: true },
);

function onAddSubfolder(parentId: string) {
  pendingExpand = parentId;
  emit('add-subfolder', parentId);
}
</script>

<style scoped lang="scss">
@use './media-ui';

.left-pane {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 10px 14px 14px;
}
.left-toolbar { display: flex; align-items: center; gap: 6px; }
.left-toolbar .mini-search { flex: 1; }

.folder-tree { flex: 1; min-height: 0; overflow-y: auto; }
.folder-tree :deep(.q-tree__node-header) { border-radius: 4px; padding: 4px 6px; margin-top: 1px; }
.folder-tree :deep(.q-tree__node-header:hover) { background: rgba(255, 255, 255, 0.04); }
.folder-tree :deep(.q-tree__node--selected > .q-tree__node-header) { background: rgba(253, 200, 0, 0.1); box-shadow: inset 2px 0 0 var(--sd-gold); }
.folder-tree :deep(.q-tree__node--selected .tree-node-label) { color: var(--sd-gold); }
.folder-tree :deep(.q-tree__arrow) { color: var(--sd-ink-muted); }
.folder-tree :deep(.q-focus-helper) { display: none; }

.tree-node { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; }
.tree-node-icon { color: var(--sd-gold); flex-shrink: 0; }
.tree-node-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; color: var(--sd-ink); }
.tree-node-count { color: var(--sd-ink-muted); font-size: 0.6875rem; }
.tree-node-actions {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--sd-ink-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s;

  &:hover { color: var(--sd-ink); background: rgba(255, 255, 255, 0.06); }
  &:focus-visible { opacity: 1; outline: 2px solid var(--sd-gold); outline-offset: -2px; }
}
.folder-tree :deep(.q-tree__node-header:hover) .tree-node-actions,
.folder-tree :deep(.q-tree__node--selected > .q-tree__node-header) .tree-node-actions { opacity: 1; }

.empty-tree {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 28px 12px;
  text-align: center;
  color: var(--sd-ink);
  font-size: 0.8125rem;
}
.empty-tree-icon { color: var(--sd-gold-line); }
.empty-tree-hint { color: var(--sd-ink-muted); font-size: 0.75rem; }
</style>

<style lang="scss">
/* Folder menus are mounted in <body>, outside the window base */
.media-menu { background: #0A1630; border: 1px solid rgba(253, 200, 0, 0.18); border-radius: 6px; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5); }
.media-menu-list { padding: 4px; min-width: 180px; }
.media-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: #F3F5FA;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;

  .q-icon { color: #FDC800; }
  &:hover, &:focus-visible { background: rgba(255, 255, 255, 0.06); outline: none; }
  &--danger, &--danger .q-icon { color: #F87171; }
}
.media-menu-divider { height: 1px; margin: 4px 6px; background: rgba(255, 255, 255, 0.08); }
</style>
