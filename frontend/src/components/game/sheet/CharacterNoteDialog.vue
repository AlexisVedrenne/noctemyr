<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--wide note-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="note ? t('game.notes.dialogTitleEdit') : t('game.notes.dialogTitleCreate')"
        :subtitle="t('game.notes.dialogSubtitle')"
        icon="mdi-notebook-edit-outline"
        :title-id="titleId"
        @close="requestClose"
      />

      <div class="seuil-dialog-body">
        <q-input
          v-model="form.title"
          :label="t('game.notes.titleLabel')"
          outlined dense stack-label autofocus
          maxlength="200"
        >
          <template #prepend><q-icon name="mdi-format-title" size="18px" /></template>
        </q-input>

        <div class="nd-row">
          <label class="toggle-row nd-toggle">
            <span class="nd-toggle-text">
              <span class="field-label">{{ t('game.notes.sharedLabel') }}</span>
              <span class="field-hint">{{ form.isShared ? t('game.notes.sharedHint') : t('game.notes.privateHint') }}</span>
            </span>
            <q-toggle v-model="form.isShared" dense :aria-label="t('game.notes.sharedLabel')" />
          </label>
          <label class="toggle-row nd-toggle">
            <span class="nd-toggle-text">
              <span class="field-label">{{ t('game.notes.pinLabel') }}</span>
              <span class="field-hint">{{ t('game.notes.pinHint') }}</span>
            </span>
            <q-toggle v-model="form.isPinned" dense :aria-label="t('game.notes.pinLabel')" />
          </label>
        </div>

        <div class="form-section">
          <span class="field-label">{{ t('game.notes.contentLabel') }}</span>
          <div class="nd-editor">
            <div v-if="editor" class="nd-toolbar">
              <button
                v-for="action in toolbarActions"
                :key="action.icon"
                type="button"
                class="nd-tool"
                :class="{ 'nd-tool--on': action.active?.() }"
                :aria-label="action.label"
                :title="action.label"
                @click="action.command()"
              >
                <q-icon :name="action.icon" size="16px" />
              </button>
            </div>
            <editor-content v-if="editor" :editor="editor" class="nd-content" />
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
          :label="note ? t('game.notes.save') : t('game.notes.create')"
          :icon="note ? 'mdi-content-save-outline' : 'mdi-plus'"
          :loading="saving"
          :disable="!form.title.trim() || saving"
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
import type { CharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';
import { CharacterNoteStore } from 'src/stores/characterNote';
import { useRichTextEditor } from 'src/composables/ui/useRichTextEditor';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { apiErrorMessage } from 'src/plugin/apiError';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Writes a new note on a character, or edits `note` (its author only). */
const props = defineProps<{ note: CharacterNoteDto | null; characterId: string; campaignId: string }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const titleId = `nd-${Math.random().toString(36).slice(2, 8)}`;
const store = CharacterNoteStore();
const { confirm, open: confirming } = useSeuilConfirm();
const { editor, toolbarActions } = useRichTextEditor();

const saving = ref(false);
const error = ref('');
const form = ref({ title: '', isShared: false, isPinned: false });
let initial = '';
const snapshot = () => JSON.stringify([form.value, editor.value?.getHTML() ?? '']);

watch(open, (isOpen) => {
  if (!isOpen) return;
  const n = props.note;
  error.value = '';
  form.value = { title: n?.title ?? '', isShared: n?.isShared ?? false, isPinned: n?.isPinned ?? false };
  editor.value?.commands.setContent(n?.content ?? '');
  initial = snapshot();
});

/** Cancel, the cross or Escape: asks first when something was written. */
async function requestClose(): Promise<void> {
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

useEscapeToCancel(() => { if (open.value) void requestClose(); }, () => !open.value || confirming.value);

/** Saves; a refusal or a failure stays in the dialog, with what was written. */
async function onSubmit(): Promise<void> {
  if (!form.value.title.trim()) return;
  error.value = '';
  saving.value = true;
  try {
    const payload = { ...form.value, title: form.value.title.trim(), content: editor.value?.getHTML() ?? '' };
    if (props.note) await store.update(props.note, payload);
    else await store.create(props.characterId, props.campaignId, payload);
    open.value = false;
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
@use '../../map/stage-config/stage-form.scss';

.nd-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 560px) { .nd-row { grid-template-columns: 1fr; } }
.nd-toggle { cursor: pointer; padding: 8px 12px; }
.nd-toggle-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }

.nd-editor {
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  overflow: hidden;
  transition: border-color 0.12s;
  &:focus-within { border-color: var(--sd-gold); }
}
.nd-toolbar { display: flex; flex-wrap: wrap; gap: 2px; padding: 4px 6px; border-bottom: 1px solid var(--sd-line-soft); }
.nd-tool {
  width: 30px; height: 30px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 4px; background: none; color: var(--sd-ink-muted); cursor: pointer;
  &:hover { color: var(--sd-ink); background: rgba(255, 255, 255, 0.06); }
  &.nd-tool--on { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }
}
.nd-content :deep(.ProseMirror) {
  min-height: 200px; padding: 12px 14px; outline: none;
  color: var(--sd-ink); font-size: 0.875rem; line-height: 1.7;
}
.nd-content :deep(.ProseMirror p) { margin: 0 0 8px; }
.nd-content :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.nd-content :deep(.ProseMirror ul),
.nd-content :deep(.ProseMirror ol) { padding-left: 20px; }
.nd-content :deep(.ProseMirror blockquote) { margin: 8px 0; padding-left: 14px; border-left: 3px solid var(--sd-gold-line); color: var(--sd-ink-muted); font-style: italic; }
</style>
