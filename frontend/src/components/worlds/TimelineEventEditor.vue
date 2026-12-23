<template>
  <q-dialog model-value persistent>
    <div class="seuil-dialog seuil-dialog--wide timeline-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="initial ? $t('timeline.editor.titleEdit') : $t('timeline.editor.titleCreate')"
        :title-id="titleId"
        icon="mdi-timeline-clock-outline"
        @close="requestCancel"
      />

      <div class="seuil-dialog-body">

        <!-- Date + Ordre -->
        <div class="row-fields">
          <q-input
            v-model="form.fictiveDate"
            outlined dense dark color="primary"
            :label="$t('timeline.editor.fictiveDateLabel')"
            :placeholder="$t('timeline.editor.fictiveDatePlaceholder')"
            class="dialog-input"
            style="flex: 1"
          />
        </div>

        <!-- Titre -->
        <q-input
          v-model="form.title"
          outlined dense dark color="primary"
          :label="$t('timeline.editor.titleLabel')"
          :placeholder="$t('timeline.editor.titlePlaceholder')"
          class="dialog-input"
          autofocus
        />

        <!-- Description TipTap -->
        <div class="field-group">
          <label class="field-label">{{ $t('timeline.editor.descriptionLabel') }}</label>
          <div class="tiptap-wrapper" :class="{ 'tiptap-wrapper--focused': editorFocused }">
            <div v-if="editor" class="tiptap-toolbar">
              <button
                v-for="action in toolbarActions"
                :key="action.icon"
                type="button"
                class="toolbar-btn"
                :class="{ 'toolbar-btn--active': action.active?.() }"
                :title="action.label"
                :aria-label="action.label"
                @click="action.command()"
              >
                <q-icon :name="action.icon" size="14px" />
              </button>
              <div class="toolbar-sep" />
              <button
                type="button"
                class="toolbar-btn"
                :title="$t('timeline.editor.toolbar.undo')"
                :aria-label="$t('timeline.editor.toolbar.undo')"
                @click="editor.chain().focus().undo().run()"
              >
                <q-icon name="mdi-undo" size="14px" />
              </button>
              <button
                type="button"
                class="toolbar-btn"
                :title="$t('timeline.editor.toolbar.redo')"
                :aria-label="$t('timeline.editor.toolbar.redo')"
                @click="editor.chain().focus().redo().run()"
              >
                <q-icon name="mdi-redo" size="14px" />
              </button>
            </div>
            <editor-content v-if="editor" :editor="editor" class="tiptap-editor" />
          </div>
        </div>

        <!-- Visibilité -->
        <div class="visibility-row">
          <span class="field-label">{{ $t('timeline.editor.visibilityLabel') }}</span>
          <div class="vis-toggle" role="group" :aria-label="$t('timeline.editor.visibilityLabel')">
            <button
              type="button"
              class="vis-btn"
              :class="{ 'vis-btn--active': !form.isPublic }"
              :aria-pressed="!form.isPublic"
              @click="form.isPublic = false"
            >
              <q-icon name="mdi-lock-outline" size="13px" />
              {{ $t('lore.editor.visibilityPrivate') }}
            </button>
            <button
              type="button"
              class="vis-btn"
              :class="{ 'vis-btn--active': form.isPublic }"
              :aria-pressed="form.isPublic"
              @click="form.isPublic = true"
            >
              <q-icon name="mdi-earth" size="13px" />
              {{ $t('lore.editor.visibilityPublic') }}
            </button>
          </div>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="requestCancel" />
        <q-btn
          no-caps unelevated
          :label="initial ? $t('timeline.editor.saveBtn') : $t('timeline.editor.createBtn')"
          :loading="saving"
          :disable="!form.title.trim() || saving"
          class="seuil-dialog-ok"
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
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { useRichTextEditor } from 'src/composables/ui/useRichTextEditor';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const props = defineProps<{
  initial?: TimelineEventDto | null;
  nextOrder?: number;
}>();

const emit = defineEmits<{
  save: [payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }];
  cancel: [];
}>();

const titleId = `timeline-editor-${Math.random().toString(36).slice(2, 8)}`;
const saving = ref(false);
const editorFocused = ref(false);

const form = ref({
  fictiveDate: props.initial?.fictiveDate ?? '',
  sortOrder: props.initial?.sortOrder ?? (props.nextOrder ?? 0),
  title: props.initial?.title ?? '',
  isPublic: props.initial?.isPublic ?? false,
});

const { editor, toolbarActions } = useRichTextEditor({
  content: props.initial?.description ?? '',
  onFocus: () => { editorFocused.value = true; },
  onBlur: () => { editorFocused.value = false; },
});

// Closing asks first if anything was typed. The order is set with the arrows of the timeline.
const { t } = useI18n();
let baselineHtml: string | null = null;
const baseline = JSON.stringify({ d: form.value.fictiveDate, t: form.value.title, p: form.value.isPublic });
watch(editor, (e) => { if (e && baselineHtml === null) baselineHtml = e.getHTML(); }, { immediate: true });

const { confirm, open: confirming } = useSeuilConfirm();
async function requestCancel() {
  if (confirming.value) return;
  const now = JSON.stringify({ d: form.value.fictiveDate, t: form.value.title, p: form.value.isPublic });
  const dirty = now !== baseline || (editor.value?.getHTML() ?? '') !== (baselineHtml ?? '');
  if (!dirty) { emit('cancel'); return; }
  if (await confirm({
    title: t('common.discardTitle'),
    message: t('common.discardMsg'),
    confirmLabel: t('common.discardBtn'),
    cancelLabel: t('common.cancel'),
    danger: true,
  })) emit('cancel');
}

// Escape asks too (Quasar keeps it from a persistent dialog); not while the confirmation is open.
useEscapeToCancel(() => { void requestCancel(); }, () => confirming.value);


function onSubmit() {
  if (!form.value.title.trim()) return;
  saving.value = true;
  try {
    emit('save', {
      fictiveDate: form.value.fictiveDate,
      sortOrder: form.value.sortOrder,
      title: form.value.title.trim(),
      description: editor.value?.getHTML() ?? '',
      isPublic: form.value.isPublic,
    });
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
/* Opaque window (.seuil-dialog): the page behind no longer shows through the fields. */
.field-group { display: flex; flex-direction: column; gap: 8px; }
.field-label { font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }

/* Rich text: a night sheet, gold when focused */
.tiptap-wrapper { border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 4px; background: rgba(4, 8, 15, 0.6); transition: border-color 0.15s; }
.tiptap-wrapper:hover { border-color: rgba(253, 200, 0, 0.45); }
.tiptap-wrapper--focused, .tiptap-wrapper--focused:hover { border-color: var(--sd-gold); }
.tiptap-toolbar { display: flex; align-items: center; gap: 2px; padding: 4px 8px; border-bottom: 1px solid var(--sd-line-soft); }
.toolbar-btn {
  width: 32px; height: 32px; display: grid; place-items: center;
  background: none; border: 0; border-radius: 4px; color: var(--sd-ink-muted); cursor: pointer;
}
.toolbar-btn:hover { color: var(--sd-gold); }
.toolbar-btn--active { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }
.toolbar-sep { width: 1px; height: 16px; margin: 0 4px; background: var(--sd-line-soft); }
.tiptap-editor :deep(.ProseMirror) { min-height: 140px; padding: 12px 16px; outline: none; color: var(--sd-ink); line-height: 1.6; }
/* The wrapper turns gold when focused: no second ring around the text. */
.tiptap-editor :deep(.ProseMirror:focus),
.tiptap-editor :deep(.ProseMirror:focus-visible) { outline: none; box-shadow: none; }
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px; color: inherit; }
.tiptap-editor :deep(.ProseMirror blockquote) { border-left: 2px solid var(--sd-gold-line); padding-left: 12px; color: var(--sd-ink-muted); margin: 8px 0; }

/* Visibility: two choices, the chosen one gold */
.visibility-row { display: flex; flex-direction: column; gap: 8px; }
.vis-toggle { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid var(--sd-line-soft); border-radius: 4px; overflow: hidden; }
.vis-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 4px 12px; text-align: left;
  background: none; border: 0; color: var(--sd-ink-muted); font: inherit; font-size: 0.75rem; cursor: pointer;
}
.vis-btn + .vis-btn { border-left: 1px solid var(--sd-line-soft); }
.vis-btn:hover { color: var(--sd-ink); }
.vis-btn--active { background: var(--sd-gold); color: #111827; }
.vis-btn--active:hover { color: #111827; }
</style>
