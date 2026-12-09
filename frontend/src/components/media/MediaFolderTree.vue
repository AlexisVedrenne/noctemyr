<template>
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
      <button type="button" class="action-btn" :aria-label="$t('media.explorer.refresh')" @click="emit('refresh')">
        <q-icon name="mdi-refresh" size="16px" />
        <q-tooltip>{{ $t('media.explorer.refresh') }}</q-tooltip>
      </button>
      <button type="button" class="action-btn action-btn--primary" :aria-label="$t('media.explorer.newFolder')" @click="emit('create-root')">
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
      v-model:selected="selected"
      v-model:expanded="expanded"
      dark
      class="folder-tree"
    >
      <template #default-header="{ node }">
        <div class="tree-node">
          <q-icon
            :name="selected === node.id ? 'mdi-folder-open' : 'mdi-folder'"
            size="16px"
            class="tree-node-icon"
          />
          <span class="tree-node-label">{{ node.label }}</span>
          <!-- Same actions as the right-click menu, reachable without it -->
          <button
            type="button"
            class="tree-node-actions"
            :aria-label="$t('media.explorer.folderActions', { name: node.label })"
            @click.stop
          >
            <q-icon name="mdi-dots-horizontal" size="14px" />
            <q-menu @before-show="selected = node.id">
              <div class="ctx-menu">
                <button v-close-popup type="button" class="ctx-item" @click="onAddSubfolder(node.id)">
                  <q-icon name="mdi-folder-plus-outline" size="14px" />
                  {{ $t('media.explorer.subFolder') }}
                </button>
                <button v-close-popup type="button" class="ctx-item" @click="emit('rename', { id: node.id, name: node.label })">
                  <q-icon name="mdi-pencil-outline" size="14px" />
                  {{ $t('media.explorer.rename') }}
                </button>
                <div class="ctx-divider" />
                <button v-close-popup type="button" class="ctx-item ctx-item--danger" @click="emit('delete', { id: node.id, name: node.label })">
                  <q-icon name="mdi-delete-outline" size="14px" />
                  {{ $t('media.explorer.delete') }}
                </button>
              </div>
            </q-menu>
          </button>
          <q-menu context-menu @before-show="selected = node.id">
            <div class="ctx-menu">
              <button v-close-popup class="ctx-item" @click="onAddSubfolder(node.id)">
                <q-icon name="mdi-folder-plus-outline" size="14px" />
                {{ $t('media.explorer.subFolder') }}
              </button>
              <button v-close-popup class="ctx-item" @click="emit('rename', { id: node.id, name: node.label })">
                <q-icon name="mdi-pencil-outline" size="14px" />
                {{ $t('media.explorer.rename') }}
              </button>
              <div class="ctx-divider" />
              <button v-close-popup class="ctx-item ctx-item--danger" @click="emit('delete', { id: node.id, name: node.label })">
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
      <span class="empty-tree-hint">{{ $t('media.explorer.noFolderHint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MediaFolder } from './mediaTypes';

/** Left pane of the media explorer: searchable folder tree with a context menu per folder. */
const props = defineProps<{ folders: MediaFolder[] }>();
const selected = defineModel<string | null>('selected', { required: true });
const emit = defineEmits<{
  refresh: [];
  'create-root': [];
  'add-subfolder': [parentId: string];
  rename: [folder: { id: string; name: string }];
  delete: [folder: { id: string; name: string }];
}>();

const { t: $t } = useI18n();

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

const filter = ref('');

const treeNodes = computed<TreeNode[]>(() => {
  const toNode = (f: MediaFolder): TreeNode => ({
    id: f.id,
    label: f.name,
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
  width: 100%;
}
.tree-node-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: #A5B4FC;
  cursor: pointer;
}
.tree-node-actions:hover { background: rgba(99, 102, 241, 0.18); }
.tree-node-actions:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 1px; }
.empty-tree-hint { font-size: 12px; color: #A5B4FC; text-align: center; }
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
</style>
