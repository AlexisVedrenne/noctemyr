<template>
  <q-dialog model-value persistent maximized transition-show="slide-up" transition-hide="slide-down">
    <!-- .seuil-dialog for its tokens (night and gold, also in the game); full screen here. -->
    <div class="seuil-dialog editor-root" role="dialog" :aria-label="initial ? $t('lore.editor.titleEdit') : $t('lore.editor.titleCreate')">
      <!-- Barre top -->
      <div class="editor-topbar">
        <q-btn flat no-caps icon="mdi-arrow-left" class="seuil-dialog-cancel topbar-back" :label="$t('common.cancel')" @click="requestCancel" />

        <div class="topbar-center">
          <span class="topbar-label">{{ initial ? $t('lore.editor.titleEdit') : $t('lore.editor.titleCreate') }}</span>
        </div>

        <div class="topbar-right">
          <!-- Visibilité -->
          <button
            type="button"
            class="visibility-pill"
            :class="{ 'visibility-pill--public': form.isPublic }"
            :aria-pressed="form.isPublic"
            :title="$t('lore.editor.visibilityToggle')"
            @click="form.isPublic = !form.isPublic"
          >
            <q-icon :name="form.isPublic ? 'mdi-eye-outline' : 'mdi-lock-outline'" size="16px" />
            <span>{{ form.isPublic ? $t('lore.editor.visibilityPublic') : (allowPrivate ? $t('lore.editor.visibilityPrivate') : $t('lore.editor.visibilityDraft')) }}</span>
          </button>

          <q-btn
            no-caps unelevated
            :label="isMobile ? undefined : (initial ? $t('lore.editor.saveBtn') : $t('lore.editor.publishBtn'))"
            icon="mdi-check"
            class="seuil-dialog-ok btn-save"
            :aria-label="initial ? $t('lore.editor.saveBtn') : $t('lore.editor.publishBtn')"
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
            :aria-label="$t('lore.editor.titlePlaceholder')"
            autofocus
          />

          <!-- Tags -->
          <div class="page-tags-row">
            <q-icon name="mdi-tag-outline" size="14px" class="tag-icon q-mr-xs" />
            <div class="tags-chips">
              <span v-for="(tag, i) in form.tags" :key="tag" class="tag-chip">
                {{ tag }}
                <button type="button" class="tag-remove" :aria-label="$t('lore.editor.removeTag', { tag })" @click="removeTag(i)">×</button>
              </span>
              <input
                v-model="tagInput"
                class="tag-input"
                :placeholder="$t('lore.editor.tagPlaceholder')"
                :aria-label="$t('lore.editor.tagPlaceholder')"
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
                class="toolbar-btn" :class="{ active: a.active?.() }" :title="a.label" :aria-label="a.label"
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
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { useRichTextEditor } from 'src/composables/ui/useRichTextEditor';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import { useScreen } from 'src/composables/ui/useScreen';

const { isMobile } = useScreen();

const props = withDefaults(defineProps<{
  initial?: LoreArticleDto | null;
  /**
   * World owner: private = visible to them only. Anyone else (a player about their character):
   * private = a draft visible to them and the world owner.
   */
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

const { confirm, open: confirming } = useSeuilConfirm();
async function requestCancel() {
  if (confirming.value) return;
  if (!isDirty()) { emit('cancel'); return; }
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

<style scoped>
/* Full screen: the window tokens of .seuil-dialog, without its frame. */
.editor-root.seuil-dialog {
  width: 100%; max-width: none; height: 100vh; max-height: none;
  border: 0; border-radius: 0; box-shadow: none; background: var(--sd-night-0);
}
.editor-root.seuil-dialog::before { display: none; }

/* --- Top bar --- */
.editor-topbar {
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px;
  padding: 8px 24px; background: var(--sd-night-1); border-bottom: 1px solid var(--sd-line-soft); flex-shrink: 0;
}
.topbar-back { justify-self: start; }
.topbar-label { font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--sd-ink-muted); }
.topbar-right { justify-self: end; display: flex; align-items: center; gap: 12px; }
.visibility-pill {
  display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 12px;
  font: inherit; font-size: 0.75rem; cursor: pointer;
  background: transparent; color: var(--sd-ink-muted);
  border: 1px solid var(--sd-line-soft); border-radius: 99px;
}
.visibility-pill:hover { color: var(--sd-ink); border-color: var(--sd-line); }
.visibility-pill--public { color: var(--sd-gold); border-color: var(--sd-gold-line); }

/* --- The page: a manuscript sheet with a gold thread inside its edge --- */
.editor-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 48px 24px 96px; }
.editor-page {
  position: relative; max-width: 820px; margin: 0 auto; padding: 48px 56px 56px;
  background: linear-gradient(160deg, var(--sd-night-1) 0%, #081226 100%);
  border: 1px solid var(--sd-line-soft); border-radius: 8px;
}
.editor-page::before {
  content: ''; position: absolute; inset: 8px; pointer-events: none;
  border: 1px solid rgba(253, 200, 0, 0.08); border-radius: 4px;
}
.page-title-input {
  display: block; width: 100%; padding: 0 0 8px;
  background: none; border: 0; border-bottom: 1px solid var(--sd-line);
  font-family: var(--sd-display); font-size: clamp(2rem, 4vw, 3rem); line-height: 1.15; color: var(--sd-ink);
  transition: border-color 0.2s;
}
.page-title-input::placeholder { color: rgba(174, 185, 211, 0.45); }
/* No ring around the title: its gold underline says where the cursor is. */
.page-title-input:focus, .page-title-input:focus-visible { outline: none; box-shadow: none; border-bottom-color: var(--sd-gold); }

.page-tags-row { display: flex; align-items: center; gap: 8px; margin-top: 16px; }
.tag-icon { color: var(--sd-ink-muted); }
.tags-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; flex: 1; }
.tag-chip {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px 2px 8px;
  font-size: 0.75rem; color: var(--sd-gold); border: 1px solid var(--sd-gold-line); border-radius: 4px;
}
.tag-remove { width: 20px; height: 20px; display: grid; place-items: center; background: none; border: 0; color: inherit; cursor: pointer; font-size: 1rem; line-height: 1; }
.tag-remove:hover { color: #F87171; }
.tag-input { flex: 1; min-width: 160px; min-height: 32px; background: none; border: 0; color: var(--sd-ink); font: inherit; font-size: 0.875rem; }
.tag-input::placeholder { color: var(--sd-ink-muted); }
.tag-input:focus, .tag-input:focus-visible { outline: none; box-shadow: none; }

.page-divider { height: 1px; margin: 24px 0 8px; background: linear-gradient(90deg, var(--sd-line), transparent); }

/* --- Toolbar: stays at hand while writing --- */
.tiptap-toolbar {
  position: sticky; top: -48px; z-index: 2; margin: 0 -16px 8px; padding: 8px 16px;
  background: linear-gradient(160deg, var(--sd-night-1) 0%, #081226 100%);
  border-bottom: 1px solid var(--sd-line-soft);
}
.toolbar-group { display: flex; flex-wrap: wrap; gap: 2px; }
.toolbar-btn {
  width: 36px; height: 36px; display: grid; place-items: center;
  background: none; border: 0; border-radius: 4px; color: var(--sd-ink-muted); cursor: pointer;
}
.toolbar-btn:hover { color: var(--sd-gold); }
.toolbar-btn.active { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }

/* --- Writing --- */
.tiptap-editor :deep(.ProseMirror) {
  outline: none; min-height: 45vh; padding: 8px 0 24px;
  color: #DCE3F2; font-size: 1rem; line-height: 1.8; caret-color: var(--sd-gold);
}
/* The page itself shows where one writes: no focus ring around the text. */
.tiptap-editor :deep(.ProseMirror:focus),
.tiptap-editor :deep(.ProseMirror:focus-visible) { outline: none; box-shadow: none; }
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 1em; color: inherit; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1),
.tiptap-editor :deep(.ProseMirror h2) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-ink); }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.8em; margin: 1.2em 0 0.4em; padding-bottom: 6px; border-bottom: 1px solid var(--sd-line); }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.35em; margin: 1.1em 0 0.3em; }
.tiptap-editor :deep(.ProseMirror h3) { font-size: 0.85em; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-gold); margin: 1em 0 0.3em; }
.tiptap-editor :deep(.ProseMirror strong) { color: var(--sd-ink); }
.tiptap-editor :deep(.ProseMirror em) { color: var(--sd-gold); }
.tiptap-editor :deep(.ProseMirror blockquote) {
  margin: 1.2em 0; padding: 12px 20px; border-left: 2px solid var(--sd-gold); background: rgba(253, 200, 0, 0.05);
  color: var(--sd-ink-muted); font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) { border: none; height: 1px; width: 60%; margin: 2em auto; background: linear-gradient(90deg, transparent, var(--sd-gold-line), transparent); }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 1.6rem; margin: 0.6em 0; }
.tiptap-editor :deep(.ProseMirror .is-editor-empty:first-child::before) {
  content: var(--editor-placeholder, 'Commencez à écrire votre récit…');
  float: left; height: 0; pointer-events: none; font-style: italic; color: rgba(174, 185, 211, 0.5);
}

@media (max-width: 760px) {
  .editor-topbar { padding: 8px; gap: 8px; }
  .topbar-center { display: none; }
  .editor-topbar { grid-template-columns: auto 1fr; }
  .editor-scroll { padding: 16px 8px 96px; }
  .editor-page { padding: 24px 20px 32px; }
  .tiptap-toolbar { top: -16px; margin: 0 -8px 8px; padding: 8px; }
}
</style>
