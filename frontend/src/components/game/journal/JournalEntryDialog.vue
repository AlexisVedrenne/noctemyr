<template>
  <q-dialog v-model="open" persistent>
    <div class="journal-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-book-edit-outline" size="16px" />
        </div>
        <div class="header-title">
          {{ entry ? t('game.journalPanel.dialogTitleEdit') : t('game.journalPanel.dialogTitleCreate') }}
        </div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" :aria-label="t('common.close')" @click="requestClose" />
      </div>

      <div class="dialog-body">
        <!-- Title -->
        <q-input
          v-model="form.title"
          :label="t('game.journalPanel.titleLabel')"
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
            :label="t('game.journalPanel.dateLabel')"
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
                        :label="t('game.journalPanel.dateClear')"
                        color="grey-6"
                        @click="form.sessionDate = ''"
                      />
                      <q-space />
                      <q-btn v-close-popup flat dense no-caps :label="t('game.journalPanel.dateClose')" color="primary" />
                    </div>
                  </q-date>
                </q-popup-proxy>
              </q-icon>
            </template>
          </q-input>

          <div class="visibility-toggle" :class="{ 'visibility-toggle--public': form.isPublic }">
            <q-toggle v-model="form.isPublic" color="primary" dense :aria-label="t('game.journalPanel.visibilityLabel')" />
            <span class="visibility-label">
              {{ form.isPublic ? t('game.journalPanel.visibilityPublic') : t('game.journalPanel.visibilityPrivate') }}
            </span>
          </div>
        </div>

        <!-- TipTap editor -->
        <div>
          <div class="field-label">{{ t('game.journalPanel.contentLabel') }}</div>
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

      <div v-if="error" class="dialog-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="16px" />
        <span>{{ error }}</span>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="saving" @click="requestClose">{{ t('common.cancel') }}</button>
        <q-btn
          :label="entry ? t('game.journalPanel.saveBtn') : t('game.journalPanel.createBtn')"
          :icon="entry ? 'mdi-content-save-outline' : 'mdi-plus'"
          no-caps :loading="saving"
          :disable="!form.title.trim() || saving"
          class="btn-submit"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { EditorContent } from '@tiptap/vue-3';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { useRichTextEditor } from 'src/composables/useRichTextEditor';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { apiErrorMessage } from 'src/plugin/apiError';
import dialog from 'src/plugin/dialog';

/** Create a journal entry, or edit `entry` when given. */
const props = defineProps<{ entry: JournalEntryDto | null }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const journalStore = JournalStore();
const campaignStore = CampaignStore();
const { editor, toolbarActions } = useRichTextEditor();

const saving = ref(false);
const error = ref('');
const form = ref({ title: '', sessionDate: '', isPublic: false });
// What the dialog opened with: closing after a change asks before dropping it.
let initial = '';
const snapshot = () => JSON.stringify([form.value, editor.value?.getHTML() ?? '']);

watch(open, (isOpen) => {
  if (!isOpen) return;
  const e = props.entry;
  error.value = '';
  form.value = {
    title: e?.title ?? '',
    sessionDate: e?.sessionDate ? e.sessionDate.substring(0, 10) : '',
    isPublic: e?.isPublic ?? false,
  };
  editor.value?.commands.setContent(e?.content ?? '');
  initial = snapshot();
});

const confirming = ref(false);
/** Cancel, the cross or Escape: asks first when something was written. */
function requestClose() {
  if (saving.value) return;
  if (snapshot() === initial) { open.value = false; return; }
  confirming.value = true;
  dialog.showDialog(t('common.discardTitle'), t('common.discardMsg'), t('common.discardBtn'),
    () => { confirming.value = false; open.value = false; }, undefined, t('common.cancel'),
    () => { confirming.value = false; });
}

// Escape (the dialog is persistent): not while the date picker or the discard question is open.
useEscapeToCancel(() => { if (open.value) requestClose(); }, () => !open.value || confirming.value || !!document.querySelector('.q-menu'));

/** Saves; a refusal or a failure stays in the dialog, with what was written. */
async function onSubmit() {
  if (!form.value.title.trim()) return;
  error.value = '';
  saving.value = true;
  try {
    const content = editor.value?.getHTML() ?? '';
    const sessionDate = form.value.sessionDate || null;
    if (props.entry) {
      await journalStore.updateEntry({
        id: props.entry.id,
        title: form.value.title,
        content,
        sessionDate,
        isPublic: form.value.isPublic,
      });
    } else {
      const campaignId = campaignStore.currentCampaignId;
      if (!campaignId) return;
      await journalStore.createEntry({ title: form.value.title, content, sessionDate, campaignId, isPublic: form.value.isPublic });
    }
    open.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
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
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 12px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
}
</style>
