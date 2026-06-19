<template>
  <q-dialog model-value persistent @keyup.esc="$emit('cancel')">
    <div class="timeline-dialog">

      <!-- Accent bar -->
      <div class="header-bar" />

      <!-- Header -->
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-timeline-clock-outline" size="16px" />
        </div>
        <span class="header-title">
          {{ initial ? $t('timeline.editor.titleEdit') : $t('timeline.editor.titleCreate') }}
        </span>
        <button class="close-btn" type="button" @click="$emit('cancel')">
          <q-icon name="mdi-close" size="18px" />
        </button>
      </div>

      <!-- Body -->
      <div class="dialog-body">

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
          <q-input
            v-model.number="form.sortOrder"
            outlined dense dark color="primary"
            type="number"
            :label="$t('timeline.editor.orderLabel')"
            class="dialog-input"
            style="width: 80px"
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
                @click="action.command()"
              >
                <q-icon :name="action.icon" size="14px" />
              </button>
              <div class="toolbar-sep" />
              <button
                type="button"
                class="toolbar-btn"
                :title="$t('timeline.editor.toolbar.undo')"
                @click="editor.chain().focus().undo().run()"
              >
                <q-icon name="mdi-undo" size="14px" />
              </button>
              <button
                type="button"
                class="toolbar-btn"
                :title="$t('timeline.editor.toolbar.redo')"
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
          <div class="vis-toggle">
            <button
              type="button"
              class="vis-btn"
              :class="{ 'vis-btn--active': !form.isPublic }"
              @click="form.isPublic = false"
            >
              <q-icon name="mdi-lock-outline" size="13px" />
              {{ $t('lore.editor.visibilityPrivate') }}
            </button>
            <button
              type="button"
              class="vis-btn vis-btn--public"
              :class="{ 'vis-btn--active-public': form.isPublic }"
              @click="form.isPublic = true"
            >
              <q-icon name="mdi-earth" size="13px" />
              {{ $t('lore.editor.visibilityPublic') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="dialog-footer">
        <button type="button" class="btn-cancel" @click="$emit('cancel')">{{ $t('common.cancel') }}</button>
        <q-btn
          no-caps unelevated
          :label="initial ? $t('timeline.editor.saveBtn') : $t('timeline.editor.createBtn')"
          :loading="saving"
          :disable="!form.title.trim() || saving"
          class="btn-submit"
          @click="onSubmit"
        />
      </div>

    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';

const props = defineProps<{
  initial?: TimelineEventDto | null;
  nextOrder?: number;
}>();

const emit = defineEmits<{
  save: [payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }];
  cancel: [];
}>();

const { t } = useI18n();
const saving = ref(false);
const editorFocused = ref(false);

const form = ref({
  fictiveDate: props.initial?.fictiveDate ?? '',
  sortOrder: props.initial?.sortOrder ?? (props.nextOrder ?? 0),
  title: props.initial?.title ?? '',
  isPublic: props.initial?.isPublic ?? false,
});

const editor = useEditor({
  extensions: [StarterKit],
  content: props.initial?.description ?? '',
  editorProps: { attributes: { class: 'tiptap-content' } },
  onFocus: () => { editorFocused.value = true; },
  onBlur: () => { editorFocused.value = false; },
});

const toolbarActions = computed(() => [
  { icon: 'format_bold', label: t('lore.editor.toolbar.bold'), active: () => editor.value?.isActive('bold'), command: () => editor.value?.chain().focus().toggleBold().run() },
  { icon: 'format_italic', label: t('lore.editor.toolbar.italic'), active: () => editor.value?.isActive('italic'), command: () => editor.value?.chain().focus().toggleItalic().run() },
  { icon: 'format_list_bulleted', label: t('timeline.editor.toolbar.bulletList'), active: () => editor.value?.isActive('bulletList'), command: () => editor.value?.chain().focus().toggleBulletList().run() },
  { icon: 'format_list_numbered', label: t('lore.editor.toolbar.orderedList'), active: () => editor.value?.isActive('orderedList'), command: () => editor.value?.chain().focus().toggleOrderedList().run() },
  { icon: 'format_quote', label: t('lore.editor.toolbar.blockquote'), active: () => editor.value?.isActive('blockquote'), command: () => editor.value?.chain().focus().toggleBlockquote().run() },
  { icon: 'horizontal_rule', label: t('lore.editor.toolbar.hr'), active: () => false, command: () => editor.value?.chain().focus().setHorizontalRule().run() },
]);

onBeforeUnmount(() => editor.value?.destroy());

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

<style scoped lang="scss">
.timeline-dialog {
  width: 580px;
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

// ── Accent bar ──
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

// ── Header ──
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
  flex-shrink: 0;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(165, 180, 252, 0.45);
  display: flex;
  align-items: center;
  padding: 4px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: #EEF2FF;
    background: rgba(255, 255, 255, 0.06);
  }
}

// ── Body ──
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.25); border-radius: 2px; }
}

.row-fields {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-label {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: rgba(165, 180, 252, 0.55);
}

.dialog-input {
  :deep(.q-field__control) {
    background: rgba(255, 255, 255, 0.05) !important;
    border-radius: 8px !important;
  }
  :deep(.q-field__control::before) {
    border-color: rgba(167, 139, 250, 0.22) !important;
  }
  :deep(.q-field__control:hover::before) {
    border-color: rgba(167, 139, 250, 0.45) !important;
  }
  :deep(.q-field__native),
  :deep(.q-field__input) {
    color: #EEF2FF !important;
    font-family: 'Inter', sans-serif;
    font-size: 14px;
    &::placeholder { color: rgba(165, 180, 252, 0.28) !important; }
  }
  :deep(.q-field__label) {
    color: rgba(165, 180, 252, 0.55) !important;
    font-family: 'Inter', sans-serif;
    font-size: 12px;
  }
  :deep(.q-field--focused .q-field__label) { color: #A78BFA !important; }
}

// ── TipTap ──
.tiptap-wrapper {
  border: 1px solid rgba(167, 139, 250, 0.20);
  border-radius: 8px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  transition: border-color 150ms ease, box-shadow 150ms ease;

  &--focused {
    border-color: rgba(99, 102, 241, 0.55);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
}

.tiptap-toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px 8px;
  background: rgba(99, 102, 241, 0.05);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-wrap: wrap;
}

.toolbar-sep {
  width: 1px;
  height: 16px;
  background: rgba(167, 139, 250, 0.18);
  margin: 0 4px;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: rgba(165, 180, 252, 0.50);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover { background: rgba(99, 102, 241, 0.12); color: #A78BFA; }
  &--active { background: rgba(99, 102, 241, 0.18) !important; color: #818CF8 !important; }
}

.tiptap-editor :deep(.ProseMirror) {
  min-height: 150px;
  max-height: 240px;
  overflow-y: auto;
  padding: 12px 14px;
  outline: none;
  color: #C7D2FE;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  line-height: 1.65;
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 6px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 2px solid rgba(167, 139, 250, 0.40);
  padding-left: 14px;
  color: rgba(165, 180, 252, 0.65);
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(167, 139, 250, 0.15);
  margin: 12px 0;
}
.tiptap-editor :deep(.ProseMirror strong) { color: #EEF2FF; font-weight: 600; }
.tiptap-editor :deep(.ProseMirror em) { color: rgba(199, 210, 254, 0.85); }

// ── Visibilité ──
.visibility-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.vis-toggle {
  display: flex;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(167, 139, 250, 0.15);
  border-radius: 8px;
  overflow: hidden;
}

.vis-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border: none;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover { color: rgba(165, 180, 252, 0.80); }

  &--active {
    background: rgba(99, 102, 241, 0.18);
    color: #818CF8;
  }

  &--public.vis-btn--active-public {
    background: rgba(245, 158, 11, 0.15);
    color: #F59E0B;
  }
}

// ── Footer ──
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-family: 'Inter', sans-serif;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  transition: all 180ms ease !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}
</style>
