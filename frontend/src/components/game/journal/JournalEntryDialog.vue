<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--wide journal-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="entry ? t('game.journalPanel.dialogTitleEdit') : t('game.journalPanel.dialogTitleCreate')"
        :subtitle="t('game.journalPanel.dialogSubtitle')"
        icon="mdi-book-edit-outline"
        :title-id="titleId"
        @close="requestClose"
      />

      <div class="seuil-dialog-body">
        <q-input
          v-model="form.title"
          :label="t('game.journalPanel.titleLabel')"
          outlined dense stack-label autofocus
        >
          <template #prepend><q-icon name="mdi-format-title" size="18px" /></template>
        </q-input>

        <div class="je-row">
          <!-- Session date: the calendar opens on click -->
          <q-input
            :model-value="dateLabel"
            :label="t('game.journalPanel.dateLabel')"
            outlined dense stack-label readonly
            class="je-date"
            :clearable="!!form.sessionDate"
            @clear="form.sessionDate = ''"
          >
            <template #prepend><q-icon name="mdi-calendar-blank-outline" size="18px" /></template>
            <q-popup-proxy cover transition-show="jump-down" transition-hide="jump-up" class="sg-pop je-cal-pop">
              <q-date
                v-model="form.sessionDate"
                mask="YYYY-MM-DD"
                dark
                minimal
                color="amber-6"
                text-color="black"
                class="je-cal"
              >
                <div class="row items-center justify-end q-gutter-sm">
                  <q-btn v-if="form.sessionDate" flat dense no-caps :label="t('game.journalPanel.dateClear')" class="je-cal-btn" @click="form.sessionDate = ''" />
                  <q-btn v-close-popup flat dense no-caps :label="t('game.journalPanel.dateClose')" class="je-cal-btn je-cal-btn--ok" />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-input>

          <label class="toggle-row je-public">
            <span class="je-public-text">
              <span class="field-label">{{ t('game.journalPanel.visibilityLabel') }}</span>
              <span class="field-hint">{{ form.isPublic ? t('game.journalPanel.visibilityPublicHint') : t('game.journalPanel.visibilityPrivateHint') }}</span>
            </span>
            <q-toggle v-model="form.isPublic" dense :aria-label="t('game.journalPanel.visibilityLabel')" />
          </label>
        </div>

        <div class="form-section">
          <span class="field-label">{{ t('game.journalPanel.contentLabel') }}</span>
          <div class="je-editor">
            <div v-if="editor" class="je-toolbar">
              <button
                v-for="action in toolbarActions"
                :key="action.icon"
                type="button"
                class="je-tool"
                :class="{ 'je-tool--on': action.active?.() }"
                :aria-label="action.label"
                :title="action.label"
                @click="action.command()"
              >
                <q-icon :name="action.icon" size="16px" />
              </button>
            </div>
            <editor-content v-if="editor" :editor="editor" class="je-content" />
          </div>
        </div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="requestClose" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          :label="entry ? t('game.journalPanel.saveBtn') : t('game.journalPanel.createBtn')"
          :icon="entry ? 'mdi-content-save-outline' : 'mdi-plus'"
          :loading="saving"
          :disable="!form.title.trim() || saving"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { EditorContent } from '@tiptap/vue-3';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { useRichTextEditor } from 'src/composables/ui/useRichTextEditor';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { formatSessionDate } from './journalFormat';

/** Create a journal entry, or edit `entry` when given. */
const props = defineProps<{ entry: JournalEntryDto | null }>();
const open = defineModel<boolean>({ required: true });

const { t, locale } = useI18n();
const titleId = `je-${Math.random().toString(36).slice(2, 8)}`;
const { confirm, open: confirming } = useSeuilConfirm();
const journalStore = JournalStore();
const campaignStore = CampaignStore();
const { editor, toolbarActions } = useRichTextEditor();

const saving = ref(false);
const error = ref('');
const form = ref({ title: '', sessionDate: '', isPublic: false });
const dateLabel = computed(() => (form.value.sessionDate ? formatSessionDate(form.value.sessionDate, locale.value) : ''));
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

/** Cancel, the cross or Escape: asks first when something was written. */
async function requestClose() {
  if (saving.value || confirming.value) return;
  if (snapshot() === initial) { open.value = false; return; }
  const ok = await confirm({
    title: t('common.discardTitle'),
    message: t('common.discardMsg'),
    confirmLabel: t('common.discardBtn'),
    cancelLabel: t('common.cancel'),
    danger: true,
  });
  if (ok) open.value = false;
}

// Escape (the dialog is persistent): not while the date picker or the discard question is open.
useEscapeToCancel(() => { if (open.value) void requestClose(); }, () => !open.value || confirming.value || !!document.querySelector('.q-menu'));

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
@use '../../map/stage-config/stage-form.scss';

.je-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 12px; align-items: stretch; }
@media (max-width: 560px) { .je-row { grid-template-columns: 1fr; } }
.je-date :deep(.q-field__native) { cursor: pointer; }
.je-public { cursor: pointer; padding: 8px 12px; }
.je-public-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }

/* Rich text editor (same as the pin editor) */
.je-editor {
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  overflow: hidden;
  transition: border-color 0.12s;

  &:focus-within { border-color: var(--sd-gold); }
}
.je-toolbar { display: flex; flex-wrap: wrap; gap: 2px; padding: 4px 6px; border-bottom: 1px solid var(--sd-line-soft); }
.je-tool {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--sd-ink-muted);
  cursor: pointer;

  &:hover { color: var(--sd-ink); background: rgba(255, 255, 255, 0.06); }
  &.je-tool--on { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }
}
.je-content :deep(.ProseMirror) {
  min-height: 240px;
  padding: 12px 14px;
  outline: none;
  color: var(--sd-ink);
  font-size: 0.875rem;
  line-height: 1.7;
}
.je-content :deep(.ProseMirror p) { margin: 0 0 8px; }
.je-content :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.je-content :deep(.ProseMirror h1),
.je-content :deep(.ProseMirror h2),
.je-content :deep(.ProseMirror h3) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-gold); margin: 12px 0 6px; line-height: 1.2; }
.je-content :deep(.ProseMirror ul),
.je-content :deep(.ProseMirror ol) { padding-left: 20px; }
.je-content :deep(.ProseMirror blockquote) { margin: 8px 0; padding-left: 14px; border-left: 3px solid var(--sd-gold-line); color: var(--sd-ink-muted); font-style: italic; }
.je-content :deep(.ProseMirror hr) { border: 0; border-top: 1px solid var(--sd-line); margin: 14px 0; }
.je-content :deep(.ProseMirror p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  color: var(--sd-ink-muted);
  pointer-events: none;
}
</style>

<style lang="scss">
/* Calendar of the session date (popup attached to <body>): night and gold */
.je-cal-pop .je-cal { background: #0A1630; color: #F3F5FA; border: 1px solid #B38D00; border-radius: 8px; font-family: 'IBM Plex Mono', ui-monospace, monospace; }
.je-cal-pop .je-cal .q-date__header { background: #10214A; }
/* Quasar's text-primary (indigo in the game) is !important: days and month / year in light ink,
   the chosen day keeps its dark text on gold */
.je-cal-pop .je-cal .q-date__navigation .q-btn,
.je-cal-pop .je-cal .q-date__calendar-item .q-btn:not(.q-btn--unelevated) { color: #F3F5FA !important; }
.je-cal-pop .je-cal .q-date__navigation .q-btn .q-icon { color: #FDC800; }
.je-cal-pop .je-cal .q-date__calendar-weekdays > div { color: #AEB9D3; }
.je-cal-pop .je-cal .q-date__today { box-shadow: 0 0 0 1px #FDC800; }
.je-cal-pop .je-cal-btn { color: #AEB9D3 !important; font-family: 'IBM Plex Mono', ui-monospace, monospace; }
.je-cal-pop .je-cal-btn--ok { color: #FDC800 !important; }
</style>
