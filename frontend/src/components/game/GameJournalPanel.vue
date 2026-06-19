<template>
  <div class="journal-panel">
    <!-- Header -->
    <div class="panel-header">
      <q-icon name="mdi-book-open-variant" color="primary" size="18px" />
      <div class="panel-title">Journal</div>
      <q-btn
        v-if="isMJ"
        dense flat round size="sm"
        icon="mdi-plus" color="primary"
        :loading="journalStore.loading"
        @click="openCreate"
      >
        <q-tooltip>{{ $t('game.journalPanel.newEntry') }}</q-tooltip>
      </q-btn>
    </div>

    <!-- Empty state -->
    <div
      v-if="groups.length === 0 && !journalStore.loading"
      class="empty-state"
    >
      <q-icon name="mdi-book-open-page-variant" size="44px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.journalPanel.emptyText') }}</div>
      <q-btn
        v-if="isMJ"
        no-caps unelevated
        icon="mdi-plus" :label="$t('game.journalPanel.createFirstBtn')"
        class="btn-create-first"
        @click="openCreate"
      />
    </div>

    <!-- Grouped entries -->
    <div v-else class="journal-body">
      <div v-for="group in groups" :key="group.key">
        <div class="group-label">{{ group.label }}</div>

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
              :color="entry.isPublic ? 'amber-4' : 'blue-grey-6'"
              size="13px"
              class="flex-shrink-0"
            />

            <div class="entry-meta col">
              <div class="entry-title" :class="{ 'text-italic': !entry.isPublic }">
                {{ entry.title }}
              </div>
              <div class="entry-sub">
                {{ entry.author?.pseudo ?? $t('world.memberList.roleMj') }}
                <span v-if="entry.sessionDate"> · {{ formatDate(entry.sessionDate) }}</span>
              </div>
            </div>

            <div v-if="isMJ" class="entry-actions" @click.stop>
              <q-btn
                flat round dense size="xs"
                :icon="entry.isPublic ? 'mdi-eye-off' : 'mdi-eye'"
                :color="entry.isPublic ? 'amber-4' : 'blue-grey-5'"
                @click="onTogglePublic(entry)"
              >
                <q-tooltip>{{ entry.isPublic ? $t('game.journalPanel.tooltipMakePrivate') : $t('game.journalPanel.tooltipPublish') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-pencil-outline" color="blue-grey-4" @click="openEdit(entry)">
                <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-delete-outline" color="red-4" @click="onDelete(entry)">
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
            </div>

            <q-icon
              :name="expandedIds.has(entry.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
              size="16px"
              class="chevron flex-shrink-0"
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
      <div class="journal-dialog">
        <div class="header-bar" />

        <div class="dialog-header">
          <div class="header-icon">
            <q-icon name="mdi-book-edit-outline" size="16px" />
          </div>
          <div class="header-title">
            {{ editing ? $t('game.journalPanel.dialogTitleEdit') : $t('game.journalPanel.dialogTitleCreate') }}
          </div>
          <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="dialogOpen = false" />
        </div>

        <div class="dialog-body">
          <!-- Title -->
          <q-input
            v-model="form.title"
            :label="$t('game.journalPanel.titleLabel')"
            outlined dense dark autofocus
            color="primary"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-format-title" color="primary" size="18px" />
            </template>
          </q-input>

          <!-- Date + visibility -->
          <div class="row items-center q-gutter-sm">
            <q-input
              v-model="form.sessionDate"
              :label="$t('game.journalPanel.dateLabel')"
              outlined dense dark readonly
              color="primary"
              class="col dialog-input date-input"
            >
              <template #append>
                <q-icon name="mdi-calendar" class="cursor-pointer" color="primary" size="18px">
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
                          :label="$t('game.journalPanel.dateClear')"
                          color="grey-6"
                          @click="form.sessionDate = ''"
                        />
                        <q-space />
                        <q-btn v-close-popup flat dense no-caps :label="$t('game.journalPanel.dateClose')" color="primary" />
                      </div>
                    </q-date>
                  </q-popup-proxy>
                </q-icon>
              </template>
            </q-input>

            <div class="visibility-toggle" :class="{ 'visibility-toggle--public': form.isPublic }">
              <q-toggle v-model="form.isPublic" color="primary" dense />
              <span class="visibility-label">
                {{ form.isPublic ? $t('game.journalPanel.visibilityPublic') : $t('game.journalPanel.visibilityPrivate') }}
              </span>
            </div>
          </div>

          <!-- TipTap editor -->
          <div>
            <div class="field-label">{{ $t('game.journalPanel.contentLabel') }}</div>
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
        </div>

        <div class="dialog-footer">
          <button class="btn-cancel" :disabled="saving" @click="dialogOpen = false">{{ $t('common.cancel') }}</button>
          <q-btn
            :label="editing ? $t('game.journalPanel.saveBtn') : $t('game.journalPanel.createBtn')"
            :icon="editing ? 'mdi-content-save-outline' : 'mdi-plus'"
            no-caps :loading="saving"
            :disable="!form.title.trim() || saving"
            class="btn-submit"
            @click="onSubmit"
          />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import dialog from 'src/plugin/dialog';
import { useSanitize } from 'src/composables/useSanitize';

const { sanitize } = useSanitize();
const { t } = useI18n();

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
  let html: string;
  if (content.trimStart().startsWith('<')) {
    html = content;
  } else {
    // Legacy plain-text markdown
    html = content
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
  return sanitize(html);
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
    label: t('game.journalPanel.toolbar.bold'),
    active: () => editor.value?.isActive('bold'),
    command: () => editor.value?.chain().focus().toggleBold().run(),
  },
  {
    icon: 'format_italic',
    label: t('game.journalPanel.toolbar.italic'),
    active: () => editor.value?.isActive('italic'),
    command: () => editor.value?.chain().focus().toggleItalic().run(),
  },
  {
    icon: 'format_list_bulleted',
    label: t('game.journalPanel.toolbar.list'),
    active: () => editor.value?.isActive('bulletList'),
    command: () => editor.value?.chain().focus().toggleBulletList().run(),
  },
  {
    icon: 'format_list_numbered',
    label: t('game.journalPanel.toolbar.orderedList'),
    active: () => editor.value?.isActive('orderedList'),
    command: () => editor.value?.chain().focus().toggleOrderedList().run(),
  },
  {
    icon: 'format_quote',
    label: t('game.journalPanel.toolbar.blockquote'),
    active: () => editor.value?.isActive('blockquote'),
    command: () => editor.value?.chain().focus().toggleBlockquote().run(),
  },
  {
    icon: 'horizontal_rule',
    label: t('game.journalPanel.toolbar.hr'),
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
    t('game.journalPanel.deleteTitle'),
    t('game.journalPanel.deleteMsg', { title: entry.title }),
    t('game.journalPanel.deleteBtn'),
    async () => { await journalStore.deleteEntry(entry.id); },
    t('game.journalPanel.deletingMsg', { title: entry.title }),
  );
}
</script>

<style scoped lang="scss">
/* ── Panel ───────────────────────────────────────────────── */
.journal-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(15, 14, 26, 0.85);
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.14);
  flex-shrink: 0;
}

.panel-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  letter-spacing: 0.01em;
}

.flex-shrink-0 { flex-shrink: 0; }

/* ── Empty state ────────────────────────────────────────── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px;
  gap: 10px;
}

.empty-icon { color: rgba(99, 102, 241, 0.30); }

.empty-text {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.40);
}

.btn-create-first {
  background: rgba(99, 102, 241, 0.15) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 8px !important;
  font-size: 12px !important;
  padding: 6px 14px !important;
  margin-top: 4px;
}

/* ── Journal body ───────────────────────────────────────── */
.journal-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.group-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: capitalize;
  color: rgba(251, 191, 36, 0.70);
  border-left: 2px solid rgba(251, 191, 36, 0.35);
  padding: 5px 12px 4px 10px;
  margin: 6px 0 2px;
}

.entry-card {
  border-bottom: 1px solid rgba(99, 102, 241, 0.06);
  transition: background 120ms ease;

  &:hover { background: rgba(99, 102, 241, 0.04); }

  &--expanded {
    background: rgba(99, 102, 241, 0.06);
    border-left: 2px solid rgba(99, 102, 241, 0.35);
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
  font-size: 12px;
  font-weight: 600;
  color: #EEF2FF;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.text-italic { color: rgba(165, 180, 252, 0.55); }
}

.entry-sub {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.40);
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

.chevron { color: rgba(165, 180, 252, 0.30); }

.entry-content {
  padding: 8px 14px 12px 28px;
  font-size: 12px;
  line-height: 1.65;
  color: rgba(165, 180, 252, 0.70);
  border-top: 1px solid rgba(99, 102, 241, 0.08);

  :deep(p) { margin: 0 0 6px 0; }
  :deep(p:last-child) { margin-bottom: 0; }

  :deep(h1), :deep(h2), :deep(h3) {
    color: rgba(251, 191, 36, 0.80);
    font-weight: 600;
    margin: 0.5em 0 0.25em;
  }
  :deep(h1) { font-size: 0.95rem; }
  :deep(h2) { font-size: 0.87rem; }
  :deep(h3) { font-size: 0.80rem; }

  :deep(strong) { color: #EEF2FF; font-weight: 600; }
  :deep(em) { color: #C4B5FD; font-style: italic; }

  :deep(code) {
    background: rgba(99, 102, 241, 0.12);
    border: 1px solid rgba(99, 102, 241, 0.20);
    padding: 1px 5px;
    border-radius: 4px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    color: #818CF8;
  }

  :deep(blockquote) {
    border-left: 3px solid rgba(251, 191, 36, 0.35);
    padding-left: 12px;
    color: rgba(165, 180, 252, 0.45);
    margin: 6px 0;
    font-style: italic;
  }

  :deep(hr) {
    border: none;
    border-top: 1px solid rgba(99, 102, 241, 0.15);
    margin: 8px 0;
  }

  :deep(ul), :deep(ol) { padding-left: 1.2rem; margin: 4px 0; }
  :deep(li) { margin: 2px 0; }
}

.entry-expand-enter-active { transition: opacity 150ms ease; }
.entry-expand-leave-active { transition: opacity 100ms ease; }
.entry-expand-enter-from, .entry-expand-leave-to { opacity: 0; }

/* ── Dialog ─────────────────────────────────────────────── */
.journal-dialog {
  width: 620px;
  max-width: 96vw;
  max-height: 90vh;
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
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.date-input { min-width: 180px; }

.field-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 6px;
}

.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.06);
  border: 1px solid rgba(99, 102, 241, 0.15);
  flex-shrink: 0;
  white-space: nowrap;

  &--public {
    background: rgba(251, 191, 36, 0.08);
    border-color: rgba(251, 191, 36, 0.25);
  }
}

.visibility-label {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.60);

  .visibility-toggle--public & { color: rgba(251, 191, 36, 0.80); }
}

/* ── Dialog inputs ──────────────────────────────────────── */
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
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
}

/* ── Footer buttons ─────────────────────────────────────── */
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
  &:disabled { opacity: 0.40; cursor: not-allowed; }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

/* ── TipTap ─────────────────────────────────────────────── */
.tiptap-wrapper {
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  transition: border-color 150ms ease;

  &:focus-within { border-color: rgba(99, 102, 241, 0.45); }
}

.tiptap-toolbar {
  display: flex;
  gap: 2px;
  padding: 6px 8px;
  background: rgba(99, 102, 241, 0.06);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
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
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover {
    background: rgba(99, 102, 241, 0.12);
    color: #A78BFA;
  }

  &--active {
    background: rgba(99, 102, 241, 0.20) !important;
    color: #818CF8 !important;
  }
}

.tiptap-editor :deep(.ProseMirror) {
  min-height: 200px;
  max-height: 320px;
  overflow-y: auto;
  padding: 12px 14px;
  outline: none;
  color: #EEF2FF;
  font-size: 14px;
  line-height: 1.65;
  font-family: 'Inter', sans-serif;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.3em; font-weight: 700; color: rgba(251, 191, 36, 0.90); margin: 10px 0 5px; }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.1em; font-weight: 600; color: rgba(251, 191, 36, 0.80); margin: 8px 0 4px; }
.tiptap-editor :deep(.ProseMirror h3) { font-size: 1em; font-weight: 600; color: #C4B5FD; margin: 6px 0 3px; }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(251, 191, 36, 0.35);
  padding-left: 14px;
  color: rgba(165, 180, 252, 0.45);
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(99, 102, 241, 0.18);
  margin: 14px 0;
}
.tiptap-editor :deep(.ProseMirror code) {
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(99, 102, 241, 0.20);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.85em;
  color: #818CF8;
}
.tiptap-editor :deep(.ProseMirror .is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  color: rgba(165, 180, 252, 0.25);
  float: left;
  height: 0;
  pointer-events: none;
}
</style>
