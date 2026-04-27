<template>
  <q-dialog model-value persistent @keyup.esc="$emit('cancel')">
    <q-card class="timeline-dialog">
      <q-card-section class="dialog-header row items-center">
        <q-icon name="timeline" color="primary" class="q-mr-sm" />
        <div class="text-subtitle1 text-cream">
          {{ initial ? 'Modifier l\'événement' : 'Nouvel événement' }}
        </div>
        <q-space />
        <q-btn flat round dense icon="close" color="grey-5" @click="$emit('cancel')" />
      </q-card-section>

      <q-separator dark />

      <q-card-section class="dialog-body q-gutter-md">
        <!-- Date fictive -->
        <q-input
          v-model="form.fictiveDate"
          label="Date fictive (texte libre)"
          placeholder="Ex: An 342 du Roi Aldric"
          dense outlined dark
          color="primary"
        />

        <!-- Titre -->
        <q-input
          v-model="form.title"
          label="Titre *"
          dense outlined dark autofocus
          color="primary"
        />

        <!-- Ordre + Visibilité -->
        <div class="row items-center q-gutter-sm">
          <q-input
            v-model.number="form.sortOrder"
            label="Ordre"
            type="number"
            dense outlined dark
            color="primary"
            class="col-3"
          />
          <div class="visibility-toggle" :class="{ 'visibility-toggle--public': form.isPublic }">
            <q-toggle v-model="form.isPublic" :color="form.isPublic ? 'amber-5' : 'grey-6'" dense />
            <span class="text-caption" :class="form.isPublic ? 'text-amber-5' : 'text-muted'">
              {{ form.isPublic ? 'Public' : 'Privé' }}
            </span>
          </div>
        </div>

        <!-- TipTap -->
        <div>
          <div class="field-label q-mb-xs">Description</div>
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
        <q-btn flat label="Annuler" color="grey-6" @click="$emit('cancel')" />
        <q-btn
          color="primary"
          :label="initial ? 'Enregistrer' : 'Créer'"
          :loading="saving"
          :disable="!form.title.trim() || saving"
          @click="onSubmit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue';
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

const saving = ref(false);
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
});

const toolbarActions = computed(() => [
  { icon: 'format_bold', label: 'Gras', active: () => editor.value?.isActive('bold'), command: () => editor.value?.chain().focus().toggleBold().run() },
  { icon: 'format_italic', label: 'Italique', active: () => editor.value?.isActive('italic'), command: () => editor.value?.chain().focus().toggleItalic().run() },
  { icon: 'format_list_bulleted', label: 'Liste', active: () => editor.value?.isActive('bulletList'), command: () => editor.value?.chain().focus().toggleBulletList().run() },
  { icon: 'format_quote', label: 'Citation', active: () => editor.value?.isActive('blockquote'), command: () => editor.value?.chain().focus().toggleBlockquote().run() },
  { icon: 'horizontal_rule', label: 'Séparateur', active: () => false, command: () => editor.value?.chain().focus().setHorizontalRule().run() },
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

.dialog-header { background: rgba(229, 91, 19, 0.08); }
.dialog-footer { background: rgba(229, 91, 19, 0.05); border-top: 1px solid rgba(229, 91, 19, 0.12); }
.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }

.dialog-body {
  flex: 1;
  overflow-y: auto;
  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: rgba(25, 15, 8, 0.4); }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.3); border-radius: 2px; }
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

.field-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}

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

  &:hover { background: rgba(229, 91, 19, 0.1); color: #d18a47; }
  &--active { background: rgba(201, 162, 39, 0.15) !important; color: #c9a227 !important; }
}

.tiptap-editor :deep(.ProseMirror) {
  min-height: 180px;
  max-height: 300px;
  overflow-y: auto;
  padding: 12px 14px;
  outline: none;
  color: #d4c4b0;
  font-size: 14px;
  line-height: 1.65;
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror ul), .tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(201, 162, 39, 0.4);
  padding-left: 14px;
  color: #8a7060;
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) { border: none; border-top: 1px solid rgba(229, 91, 19, 0.15); margin: 14px 0; }
</style>
