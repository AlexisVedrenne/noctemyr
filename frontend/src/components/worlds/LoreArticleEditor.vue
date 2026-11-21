<template>
  <q-dialog model-value persistent maximized transition-show="slide-up" transition-hide="slide-down">
    <div class="editor-root">
      <!-- Barre top -->
      <div class="editor-topbar">
        <button class="topbar-back" type="button" @click="requestCancel">
          <q-icon name="arrow_back" size="18px" />
          {{ $t('common.cancel') }}
        </button>

        <div class="topbar-center">
          <span class="topbar-label">{{ initial ? $t('lore.editor.titleEdit') : $t('lore.editor.titleCreate') }}</span>
        </div>

        <div class="topbar-right">
          <!-- Visibilité -->
          <span v-if="!allowPrivate" class="visibility-pill visibility-pill--public">
            <q-icon name="visibility" size="14px" />
            <span>{{ $t('lore.section.playerPublicNote') }}</span>
          </span>
          <button
            v-else
            type="button"
            class="visibility-pill"
            :class="{ 'visibility-pill--public': form.isPublic }"
            :aria-pressed="form.isPublic"
            :title="$t('lore.editor.visibilityToggle')"
            @click="form.isPublic = !form.isPublic"
          >
            <q-icon :name="form.isPublic ? 'visibility' : 'lock'" size="14px" />
            <span>{{ form.isPublic ? $t('lore.editor.visibilityPublic') : $t('lore.editor.visibilityPrivate') }}</span>
          </button>

          <q-btn
            no-caps unelevated
            :label="isMobile ? undefined : (initial ? $t('lore.editor.saveBtn') : $t('lore.editor.publishBtn'))"
            icon="check"
            class="btn-save"
            :loading="saving"
            :disable="!form.title.trim() || saving"
            @click="onSubmit"
          />
        </div>
      </div>

      <!-- Surface d'écriture -->
      <div class="editor-scroll">
        <div class="editor-page" :style="{ '--editor-placeholder': `'${$t('lore.editor.contentPlaceholder')}'` }">
          <!-- Titre -->
          <input
            v-model="form.title"
            class="page-title-input"
            :placeholder="$t('lore.editor.titlePlaceholder')"
            autofocus
          />

          <!-- Tags -->
          <div class="page-tags-row">
            <q-icon name="mdi-tag-outline" size="14px" class="tag-icon q-mr-xs" />
            <div class="tags-chips">
              <span v-for="(tag, i) in form.tags" :key="tag" class="tag-chip">
                {{ tag }}
                <button class="tag-remove" @click="removeTag(i)">×</button>
              </span>
              <input
                v-model="tagInput"
                class="tag-input"
                :placeholder="$t('lore.editor.tagPlaceholder')"
                @keydown.enter.prevent="addTag"
                @keydown="onTagKeydown"
                @keydown.backspace="onBackspaceTag"
              />
            </div>
          </div>

          <div class="page-divider" />

          <!-- Toolbar TipTap -->
          <div v-if="editor" class="tiptap-toolbar">
            <div class="toolbar-group">
              <button v-for="a in toolbarActions" :key="a.icon" type="button"
                class="toolbar-btn" :class="{ active: a.active?.() }" :title="a.label"
                @click="a.command()">
                <q-icon :name="a.icon" size="16px" />
              </button>
            </div>
          </div>

          <!-- Éditeur -->
          <editor-content v-if="editor" :editor="editor" class="tiptap-editor" />
        </div>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { EditorContent } from '@tiptap/vue-3';
import dialog from 'src/plugin/dialog';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { useRichTextEditor } from 'src/composables/useRichTextEditor';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import { useScreen } from 'src/composables/useScreen';

const { isMobile } = useScreen();

const props = withDefaults(defineProps<{
  initial?: LoreArticleDto | null;
  /** Only the world owner writes private lore: for a player the article is public (server rule). */
  allowPrivate?: boolean;
}>(), { allowPrivate: true });

const emit = defineEmits<{
  save: [payload: { title: string; content: string; isPublic: boolean; tags: string[]; order: number }];
  cancel: [];
}>();

const saving = ref(false);
const tagInput = ref('');

const form = ref({
  title: props.initial?.title ?? '',
  isPublic: props.initial?.isPublic ?? !props.allowPrivate,
  tags: [...(props.initial?.tags ?? [])] as string[],
  order: props.initial?.order ?? 0,
});

const { t } = useI18n();
const { editor, toolbarActions } = useRichTextEditor({
  content: props.initial?.content ?? '',
  headings: true,
});

// What was there when the editor opened: closing asks first if anything changed.
let baselineHtml: string | null = null;
const baseline = JSON.stringify({ title: form.value.title, tags: form.value.tags, isPublic: form.value.isPublic });
watch(editor, (e) => { if (e && baselineHtml === null) baselineHtml = e.getHTML(); }, { immediate: true });

function isDirty(): boolean {
  const now = JSON.stringify({ title: form.value.title, tags: form.value.tags, isPublic: form.value.isPublic });
  return now !== baseline || !!tagInput.value.trim() || (editor.value?.getHTML() ?? '') !== (baselineHtml ?? '');
}

function requestCancel() {
  if (!isDirty()) { emit('cancel'); return; }
  confirming = true;
  dialog.showDialog(t('common.discardTitle'), t('common.discardMsg'), t('common.discardBtn'), () => emit('cancel'),
    undefined, undefined, () => { confirming = false; });
}

// Escape asks too (Quasar keeps it from a persistent dialog); not while the confirmation is open.
let confirming = false;
useEscapeToCancel(requestCancel, () => confirming);


function addTag() {
  const tag = tagInput.value.trim().replace(/,/g, '');
  if (tag && !form.value.tags.includes(tag)) form.value.tags.push(tag);
  tagInput.value = '';
}

function onTagKeydown(e: KeyboardEvent) {
  if (e.key === ',') { e.preventDefault(); addTag(); }
}

function removeTag(i: number) {
  form.value.tags.splice(i, 1);
}

function onBackspaceTag() {
  if (!tagInput.value && form.value.tags.length) form.value.tags.pop();
}

function onSubmit() {
  if (!form.value.title.trim()) return;
  // A tag typed but not confirmed with Enter is kept, not dropped.
  if (tagInput.value.trim()) addTag();
  saving.value = true;
  try {
    emit('save', {
      title: form.value.title.trim(),
      content: editor.value?.getHTML() ?? '',
      isPublic: form.value.isPublic,
      tags: form.value.tags,
      order: form.value.order,
    });
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
.editor-root {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: var(--color-bg-base);
}

// ---- Topbar ----
.editor-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 24px;
  background: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  backdrop-filter: blur(12px) saturate(1.4);
  -webkit-backdrop-filter: blur(12px) saturate(1.4);

  @media (max-width: 599px) {
    padding: 8px 12px;
    gap: 8px;
  }
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  background: none;
  border: none;
  cursor: pointer;
  transition: color 150ms ease;
  flex-shrink: 0;

  &:hover { color: var(--color-text-secondary); }

  @media (max-width: 599px) {
    min-width: 44px;
    min-height: 44px;
    justify-content: center;

    span { display: none; }
  }
}

.topbar-center {
  flex: 1;
  text-align: center;

  @media (max-width: 599px) {
    display: none;
  }
}

.topbar-label {
  font-family: 'Inter', sans-serif;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.visibility-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: var(--radius-full);
  font-family: 'Inter', sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 150ms ease;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border-strong);
  color: var(--color-text-secondary);

  &:hover {
    background: var(--color-primary-dim);
    border-color: rgba(99, 102, 241, 0.30);
    color: var(--color-primary);
  }

  &--public {
    background: var(--color-primary-dim);
    border-color: rgba(99, 102, 241, 0.30);
    color: var(--color-primary);
  }

  @media (max-width: 599px) {
    padding: 5px 10px;

    span { display: none; }
  }
}

.btn-save {
  background: var(--color-primary) !important;
  color: #fff !important;
  font-family: 'Inter', sans-serif;
  font-size: 0.82rem !important;
  font-weight: 600;
  padding: 7px 18px !important;
  border-radius: var(--radius-sm) !important;
  transition: background 150ms ease, transform 150ms ease, box-shadow 150ms ease !important;
  box-shadow: 0 1px 3px rgba(99, 102, 241, 0.25);

  &:hover {
    background: var(--color-primary-hover) !important;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35) !important;
  }
}

// ---- Scroll zone ----
.editor-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 48px 24px 80px;
  background: var(--color-bg-base);

  @media (max-width: 1023px) {
    padding: 32px 16px 60px;
  }

  @media (max-width: 599px) {
    padding: 20px 12px 40px;
  }

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.20); border-radius: 3px; }
}

// ---- Page ----
.editor-page {
  max-width: 760px;
  margin: 0 auto;
}

// ---- Titre input ----
.page-title-input {
  width: 100%;
  background: none;
  border: none;
  outline: none;
  font-family: 'Gloock', serif;
  font-size: clamp(1.8rem, 4vw, 2.6rem);
  font-weight: 400;
  color: var(--color-text-primary);
  line-height: 1.2;
  margin-bottom: 16px;

  &::placeholder {
    color: var(--color-text-disabled);
  }
}

// ---- Tags ----
.tag-icon {
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.page-tags-row {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  min-height: 28px;
}

.tags-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  flex: 1;
}

.tag-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-primary);
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: var(--radius-sm);
  padding: 3px 8px;
}

.tag-remove {
  background: none;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  padding: 0;
  transition: color 150ms;

  &:hover { color: var(--color-danger); }
}

.tag-input {
  background: none;
  border: none;
  outline: none;
  font-family: 'Inter', sans-serif;
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  min-width: 120px;

  &::placeholder { color: var(--color-text-muted); }
}

// ---- Divider ----
.page-divider {
  height: 1px;
  background: linear-gradient(to right, var(--color-border-strong), transparent);
  margin-bottom: 24px;
}

// ---- Toolbar ----
.tiptap-toolbar {
  display: flex;
  gap: 4px;
  padding: 8px 0;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--color-border);
  flex-wrap: wrap;
}

.toolbar-group {
  display: flex;
  gap: 2px;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: none;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background 150ms, color 150ms;

  @media (max-width: 1023px) {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }

  &:hover {
    background: var(--color-primary-soft);
    color: var(--color-primary);
  }

  &.active {
    background: var(--color-primary-dim);
    color: var(--color-primary);
  }
}

// ---- Éditeur TipTap ----
.tiptap-editor :deep(.ProseMirror) {
  outline: none;
  min-height: 50vh;
  padding: 8px 0 40px;
  font-family: 'Inter', sans-serif;
  color: var(--color-text-primary);
  font-size: 1rem;
  line-height: 1.8;
  caret-color: var(--color-primary);
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 1em 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }

.tiptap-editor :deep(.ProseMirror h1) {
  font-family: 'Gloock', serif;
  font-size: 1.7em;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 1.2em 0 0.4em;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 6px;
}

.tiptap-editor :deep(.ProseMirror h2) {
  font-family: 'Gloock', serif;
  font-size: 1.25em;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 1.1em 0 0.3em;
}

.tiptap-editor :deep(.ProseMirror h3) {
  font-family: 'Inter', sans-serif;
  font-size: 0.85em;
  font-weight: 700;
  color: var(--color-primary);
  text-transform: uppercase;
  letter-spacing: 0.07em;
  margin: 1em 0 0.3em;
}

.tiptap-editor :deep(.ProseMirror strong) { color: var(--color-text-primary); font-weight: 700; }
.tiptap-editor :deep(.ProseMirror em) { color: var(--color-accent); font-style: italic; }

.tiptap-editor :deep(.ProseMirror blockquote) {
  margin: 1.2em 0;
  padding: 14px 20px 14px 24px;
  background: var(--color-primary-soft);
  border-left: 3px solid var(--color-primary);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  color: var(--color-text-secondary);
  font-style: italic;
}

.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  height: 1px;
  background: linear-gradient(to right, transparent, var(--color-border-strong), transparent);
  margin: 2em auto;
  width: 60%;
}

.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 1.6rem; margin: 0.6em 0; }
.tiptap-editor :deep(.ProseMirror li) { margin: 0.25em 0; }

.tiptap-editor :deep(.ProseMirror .is-editor-empty:first-child::before) {
  content: var(--editor-placeholder, 'Commencez à écrire votre récit…');
  color: var(--color-text-disabled);
  float: left;
  height: 0;
  pointer-events: none;
  font-style: italic;
}

button.visibility-pill {
  font: inherit;
  border-width: 1px;
  cursor: pointer;
}
</style>
