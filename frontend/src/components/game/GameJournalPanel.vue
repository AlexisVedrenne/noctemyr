<template>
  <div class="journal-panel">
    <!-- Header -->
    <q-card-section class="q-pb-xs journal-header">
      <div class="row items-center q-gutter-sm">
        <q-icon name="mdi-book-open-variant" color="primary" size="sm" />
        <div class="col text-subtitle2 text-cream">Journal</div>
        <q-btn
          v-if="isMJ"
          dense flat round size="sm"
          icon="add" color="primary"
          :loading="journalStore.loading"
          @click="openCreate"
        >
          <q-tooltip>Nouvelle entrée</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <q-separator dark />

    <!-- Empty state -->
    <div
      v-if="groups.length === 0 && !journalStore.loading"
      class="column items-center justify-center text-center q-pa-xl empty-state"
    >
      <q-icon name="mdi-book-open-page-variant" size="48px" color="grey-7" class="q-mb-md" />
      <div class="text-body2 text-muted q-mb-sm">Aucune entrée de journal.</div>
      <q-btn
        v-if="isMJ"
        color="primary" no-caps
        icon="add" label="Créer une entrée"
        @click="openCreate"
      />
    </div>

    <!-- Grouped entries -->
    <div v-else class="journal-body">
      <div v-for="group in groups" :key="group.key">
        <div class="group-label q-px-md q-py-xs">{{ group.label }}</div>

        <div
          v-for="entry in group.entries"
          :key="entry.id"
          class="entry-card"
          :class="{ 'entry-card--expanded': expandedIds.has(entry.id) }"
        >
          <!-- Header row -->
          <div class="entry-row" @click="toggleExpand(entry.id)">
            <q-icon
              :name="entry.isPublic ? 'mdi-eye' : 'mdi-lock'"
              :color="entry.isPublic ? 'amber-5' : 'grey-7'"
              size="14px"
              class="flex-shrink-0"
            />

            <div class="entry-meta col">
              <div class="entry-title" :class="{ 'text-italic text-muted': !entry.isPublic }">
                {{ entry.title }}
              </div>
              <div class="entry-sub">
                {{ entry.author?.pseudo ?? 'MJ' }}
                <span v-if="entry.sessionDate"> · {{ formatDate(entry.sessionDate) }}</span>
              </div>
            </div>

            <div v-if="isMJ" class="entry-actions" @click.stop>
              <q-btn
                flat round dense size="xs"
                :icon="entry.isPublic ? 'mdi-eye-off' : 'mdi-eye'"
                :color="entry.isPublic ? 'amber-5' : 'grey-6'"
                @click="onTogglePublic(entry)"
              >
                <q-tooltip>{{ entry.isPublic ? 'Rendre privé' : 'Publier aux joueurs' }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="edit" color="grey-5" @click="openEdit(entry)">
                <q-tooltip>Modifier</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="delete" color="negative" @click="onDelete(entry)">
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </div>

            <q-icon
              :name="expandedIds.has(entry.id) ? 'expand_less' : 'expand_more'"
              size="16px"
              color="grey-7"
              class="flex-shrink-0"
            />
          </div>

          <!-- Expanded content -->
          <transition name="entry-expand">
            <div
              v-if="expandedIds.has(entry.id)"
              class="entry-content"
              v-html="renderContent(entry.content)"
            />
          </transition>
        </div>
      </div>
    </div>

    <!-- Create / Edit dialog -->
    <q-dialog v-model="dialogOpen" persistent>
      <q-card class="journal-dialog" dark>
        <q-card-section class="row items-center dialog-header">
          <q-icon name="mdi-book-edit" color="primary" class="q-mr-sm" />
          <div class="text-subtitle1 text-cream">
            {{ editing ? 'Modifier l\'entrée' : 'Nouvelle entrée' }}
          </div>
          <q-space />
          <q-btn flat round dense icon="close" color="grey-5" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="editor-body q-gutter-md">
          <!-- Title -->
          <q-input
            v-model="form.title"
            label="Titre *"
            dense outlined dark autofocus
            color="primary"
          />

          <!-- Date + visibility -->
          <div class="row items-center q-gutter-sm">
            <!-- QDate popup -->
            <q-input
              v-model="form.sessionDate"
              label="Date de session"
              dense outlined dark readonly
              color="primary"
              class="col date-input"
              :placeholder="form.sessionDate ? '' : 'Choisir une date...'"
            >
              <template #append>
                <q-icon name="event" class="cursor-pointer" color="grey-6">
                  <q-popup-proxy cover transition-show="scale" transition-hide="scale">
                    <q-date
                      v-model="form.sessionDate"
                      mask="YYYY-MM-DD"
                      dark
                      color="primary"
                      text-color="white"
                    >
                      <div class="row items-center justify-between q-px-sm q-pb-sm">
                        <q-btn
                          v-if="form.sessionDate"
                          flat dense no-caps
                          label="Effacer"
                          color="grey-6"
                          @click="form.sessionDate = ''"
                        />
                        <q-space />
                        <q-btn v-close-popup flat dense no-caps label="Fermer" color="primary" />
                      </div>
                    </q-date>
                  </q-popup-proxy>
                </q-icon>
              </template>
            </q-input>

            <!-- Visibility toggle -->
            <div class="visibility-toggle" :class="{ 'visibility-toggle--public': form.isPublic }">
              <q-toggle v-model="form.isPublic" :color="form.isPublic ? 'amber-5' : 'grey-6'" dense />
              <span class="text-caption" :class="form.isPublic ? 'text-amber-5' : 'text-muted'">
                {{ form.isPublic ? 'Visible joueurs' : 'Privé (MJ)' }}
              </span>
            </div>
          </div>

          <!-- TipTap editor -->
          <div>
            <div class="field-label q-mb-xs">Contenu</div>
            <div class="tiptap-wrapper">
              <div v-if="editor" class="tiptap-toolbar">
                <button
                  v-for="action in toolbarActions"
                  :key="action.icon"
                  type="button"
                  class="toolbar-btn"
                  :class="{ 'toolbar-btn--active': action.active?.() }"
                  :title="action.label"
                  @click="action.command()"
                >
                  <q-icon :name="action.icon" size="15px" />
                </button>
              </div>
              <editor-content v-if="editor" :editor="editor" class="tiptap-editor" />
            </div>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="dialog-footer">
          <q-btn flat label="Annuler" color="grey-6" v-close-popup />
          <q-btn
            color="primary"
            :label="editing ? 'Enregistrer' : 'Créer'"
            :loading="saving"
            :disable="!form.title.trim() || saving"
            @click="onSubmit"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import dialog from 'src/plugin/dialog';

const { isMJ } = defineProps<{ isMJ: boolean }>();

const journalStore = JournalStore();
const campaignStore = CampaignStore();

onMounted(async () => {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId) await journalStore.fetchByCampaign(campaignId);
});

// Grouping by sessionDate month (or createdAt if no sessionDate)
const groups = computed(() => {
  const map = new Map<string, { key: string; label: string; entries: JournalEntryDto[] }>();

  for (const entry of journalStore.getEntries) {
    const raw = entry.sessionDate ?? entry.createdAt;
    const d = new Date(raw);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    if (!map.has(key)) map.set(key, { key, label, entries: [] });
    map.get(key)!.entries.push(entry);
  }

  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([, v]) => v);
});

// Expand state
const expandedIds = ref<Set<string>>(new Set());

function toggleExpand(id: string) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expandedIds.value = next;
}

// Date formatting
function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Content renderer — TipTap stores HTML, fallback markdown for legacy entries
function renderContent(content: string): string {
  if (!content) return '';
  if (content.trimStart().startsWith('<')) return content;
  // Legacy plain-text markdown
  return content
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^#{3} (.+)$/gm, '<h3>$1</h3>')
    .replace(/^#{2} (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/^---$/gm, '<hr/>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n/g, '<br/>');
}

// TipTap editor
const editor = useEditor({
  extensions: [StarterKit],
  content: '',
  editorProps: { attributes: { class: 'tiptap-content' } },
});

const toolbarActions = computed(() => [
  {
    icon: 'format_bold',
    label: 'Gras',
    active: () => editor.value?.isActive('bold'),
    command: () => editor.value?.chain().focus().toggleBold().run(),
  },
  {
    icon: 'format_italic',
    label: 'Italique',
    active: () => editor.value?.isActive('italic'),
    command: () => editor.value?.chain().focus().toggleItalic().run(),
  },
  {
    icon: 'format_list_bulleted',
    label: 'Liste',
    active: () => editor.value?.isActive('bulletList'),
    command: () => editor.value?.chain().focus().toggleBulletList().run(),
  },
  {
    icon: 'format_list_numbered',
    label: 'Liste numérotée',
    active: () => editor.value?.isActive('orderedList'),
    command: () => editor.value?.chain().focus().toggleOrderedList().run(),
  },
  {
    icon: 'format_quote',
    label: 'Citation',
    active: () => editor.value?.isActive('blockquote'),
    command: () => editor.value?.chain().focus().toggleBlockquote().run(),
  },
  {
    icon: 'horizontal_rule',
    label: 'Séparateur',
    active: () => false,
    command: () => editor.value?.chain().focus().setHorizontalRule().run(),
  },
]);

onBeforeUnmount(() => editor.value?.destroy());

// Toggle public inline
async function onTogglePublic(entry: JournalEntryDto) {
  await journalStore.updateEntry({
    id: entry.id,
    title: entry.title,
    content: entry.content,
    sessionDate: entry.sessionDate ?? null,
    isPublic: !entry.isPublic,
  });
}

// Dialog
const dialogOpen = ref(false);
const saving = ref(false);
const editing = ref<JournalEntryDto | null>(null);
const form = ref({ title: '', sessionDate: '', isPublic: false });

function openCreate() {
  editing.value = null;
  form.value = { title: '', sessionDate: '', isPublic: false };
  editor.value?.commands.clearContent();
  dialogOpen.value = true;
}

function openEdit(entry: JournalEntryDto) {
  editing.value = entry;
  form.value = {
    title: entry.title,
    sessionDate: entry.sessionDate ? entry.sessionDate.substring(0, 10) : '',
    isPublic: entry.isPublic,
  };
  editor.value?.commands.setContent(entry.content ?? '');
  dialogOpen.value = true;
}

async function onSubmit() {
  if (!form.value.title.trim()) return;
  saving.value = true;
  try {
    const content = editor.value?.getHTML() ?? '';
    const sessionDate = form.value.sessionDate || null;

    if (editing.value) {
      await journalStore.updateEntry({
        id: editing.value.id,
        title: form.value.title,
        content,
        sessionDate,
        isPublic: form.value.isPublic,
      });
    } else {
      const campaignId = campaignStore.currentCampaignId;
      if (!campaignId) return;
      await journalStore.createEntry({
        title: form.value.title,
        content,
        sessionDate,
        campaignId,
        isPublic: form.value.isPublic,
      });
    }
    dialogOpen.value = false;
  } finally {
    saving.value = false;
  }
}

function onDelete(entry: JournalEntryDto) {
  dialog.showDialog(
    'Supprimer l\'entrée',
    `Supprimer "${entry.title}" ? Cette action est irréversible.`,
    'Supprimer',
    async () => { await journalStore.deleteEntry(entry.id); },
    `Suppression de "${entry.title}"...`,
  );
}
</script>

<style scoped lang="scss">
.journal-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(13, 9, 6, 0.4);
}

.journal-header {
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
}

.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }
.flex-shrink-0 { flex-shrink: 0; }

.empty-state {
  flex: 1;
  color: #9a8878;
}

.journal-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.group-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: capitalize;
  color: #c9a227;
  border-left: 2px solid rgba(201, 162, 39, 0.5);
  padding-top: 6px;
  padding-bottom: 4px;
  margin-top: 4px;
  margin-bottom: 2px;
}

.entry-card {
  border-bottom: 1px solid rgba(229, 91, 19, 0.06);
  transition: background 120ms ease;

  &:hover { background: rgba(229, 91, 19, 0.03); }

  &--expanded {
    background: rgba(229, 91, 19, 0.05);
    border-left: 2px solid rgba(229, 91, 19, 0.4);
  }
}

.entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  user-select: none;
}

.entry-meta { min-width: 0; }

.entry-title {
  font-size: 0.78rem;
  font-weight: 600;
  color: #f0e4d2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-sub {
  font-size: 0.67rem;
  color: #9a8878;
  margin-top: 1px;
}

.entry-actions {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;

  .entry-card:hover & { opacity: 1; }
}

.entry-content {
  padding: 8px 16px 12px 32px;
  font-size: 0.82rem;
  line-height: 1.65;
  color: #c8b89a;
  border-top: 1px solid rgba(229, 91, 19, 0.08);

  :deep(p) { margin: 0 0 6px 0; }
  :deep(p:last-child) { margin-bottom: 0; }

  :deep(h1), :deep(h2), :deep(h3) {
    color: #c9a227;
    font-weight: 600;
    margin: 0.5em 0 0.25em;
  }
  :deep(h1) { font-size: 1rem; }
  :deep(h2) { font-size: 0.9rem; }
  :deep(h3) { font-size: 0.82rem; }

  :deep(strong) { color: #f0e4d2; font-weight: 600; }
  :deep(em) { color: #d18a47; font-style: italic; }

  :deep(code) {
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(229, 91, 19, 0.2);
    padding: 1px 5px;
    border-radius: 4px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    color: #e55b13;
  }

  :deep(blockquote) {
    border-left: 3px solid rgba(201, 162, 39, 0.4);
    padding-left: 12px;
    color: #8a7060;
    margin: 6px 0;
    font-style: italic;
  }

  :deep(hr) {
    border: none;
    border-top: 1px solid rgba(229, 91, 19, 0.2);
    margin: 8px 0;
  }

  :deep(ul), :deep(ol) { padding-left: 1.2rem; margin: 4px 0; }
  :deep(li) { margin: 2px 0; }
}

.entry-expand-enter-active { transition: opacity 150ms ease; }
.entry-expand-leave-active { transition: opacity 100ms ease; }
.entry-expand-enter-from, .entry-expand-leave-to { opacity: 0; }

// Dialog
.journal-dialog {
  min-width: 580px;
  max-width: 780px;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(19, 12, 8, 0.97);
  border: 1px solid rgba(229, 91, 19, 0.25);
  border-radius: 10px;
}

.dialog-header {
  background: rgba(229, 91, 19, 0.08);
}

.dialog-footer {
  background: rgba(229, 91, 19, 0.05);
  border-top: 1px solid rgba(229, 91, 19, 0.12);
}

.editor-body {
  flex: 1;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.date-input { min-width: 180px; }

.field-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}

.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgba(229, 91, 19, 0.05);
  border: 1px solid rgba(229, 91, 19, 0.15);
  flex-shrink: 0;
  white-space: nowrap;

  &--public {
    background: rgba(201, 162, 39, 0.08);
    border-color: rgba(201, 162, 39, 0.25);
  }
}

// TipTap
.tiptap-wrapper {
  border: 1px solid rgba(229, 91, 19, 0.15);
  border-radius: 8px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.2);
  transition: border-color 150ms ease;

  &:focus-within { border-color: rgba(201, 162, 39, 0.35); }
}

.tiptap-toolbar {
  display: flex;
  gap: 2px;
  padding: 6px 8px;
  background: rgba(229, 91, 19, 0.04);
  border-bottom: 1px solid rgba(229, 91, 19, 0.1);
  flex-wrap: wrap;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: #9a8878;
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover {
    background: rgba(229, 91, 19, 0.1);
    color: #d18a47;
  }

  &--active {
    background: rgba(201, 162, 39, 0.15) !important;
    color: #c9a227 !important;
  }
}

.tiptap-editor :deep(.ProseMirror) {
  min-height: 200px;
  max-height: 340px;
  overflow-y: auto;
  padding: 12px 14px;
  outline: none;
  color: #d4c4b0;
  font-size: 14px;
  line-height: 1.65;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.3em; font-weight: 700; color: #c9a227; margin: 10px 0 5px; }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.1em; font-weight: 600; color: #c9a227; margin: 8px 0 4px; }
.tiptap-editor :deep(.ProseMirror h3) { font-size: 1em; font-weight: 600; color: #d18a47; margin: 6px 0 3px; }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(201, 162, 39, 0.4);
  padding-left: 14px;
  color: #8a7060;
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(229, 91, 19, 0.15);
  margin: 14px 0;
}
.tiptap-editor :deep(.ProseMirror code) {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(229, 91, 19, 0.2);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.85em;
  color: #e55b13;
}
.tiptap-editor :deep(.ProseMirror .is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  color: #6b5740;
  float: left;
  height: 0;
  pointer-events: none;
}
</style>
