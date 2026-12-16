<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--wide gs-dialog" role="dialog" :aria-labelledby="titleId">
      <q-form class="seuil-dialog-form" @submit="save">
        <SeuilDialogHead
          :title="t('admin.gameSystems.dialog.title', { name: props.system.label })"
          :subtitle="props.system.key"
          icon="mdi-dice-d20-outline"
          :title-id="titleId"
          @close="requestCancel"
        />

        <div class="seuil-dialog-body">
          <q-input
            v-model="form.description"
            :label="t('admin.gameSystems.dialog.description')"
            :hint="t('admin.gameSystems.dialog.descriptionHint')"
            type="textarea"
            outlined dark
            autogrow
          />

          <div class="icon-row">
            <q-input
              v-model="form.iconUrl"
              :label="t('admin.gameSystems.dialog.iconUrl')"
              :hint="t('admin.gameSystems.dialog.iconHint')"
              outlined dense dark
              class="icon-input"
              :rules="[(v: string) => !v?.trim() || URL_RE.test(v.trim()) || t('admin.gameSystems.dialog.iconInvalid')]"
            >
              <template #prepend><q-icon name="mdi-image-outline" size="18px" /></template>
            </q-input>
            <div class="icon-preview" :aria-label="t('admin.gameSystems.dialog.iconPreview')" role="img">
              <img v-if="previewUrl && !previewBroken" :src="previewUrl" alt="" @error="previewBroken = true" />
              <q-icon v-else :name="previewBroken ? 'mdi-image-broken-variant' : 'mdi-dice-d20-outline'" size="24px" />
            </div>
          </div>
          <div v-if="previewBroken" class="field-warn">{{ t('admin.gameSystems.dialog.iconBroken') }}</div>

          <section class="field-group">
            <h3 :id="`${titleId}-rules`" class="field-label">{{ t('admin.gameSystems.dialog.rules') }}</h3>
            <div class="tiptap-wrapper" :class="{ 'tiptap-wrapper--focused': rulesFocused }">
              <div v-if="rulesEditor" class="tiptap-toolbar">
                <button
                  v-for="a in toolbarActions" :key="a.icon"
                  type="button"
                  class="toolbar-btn"
                  :class="{ 'toolbar-btn--active': a.active?.() }"
                  :title="a.label"
                  :aria-label="a.label"
                  @click="a.command()"
                >
                  <q-icon :name="a.icon" size="16px" />
                </button>
              </div>
              <editor-content v-if="rulesEditor" :editor="rulesEditor" class="tiptap-editor" :aria-labelledby="`${titleId}-rules`" />
            </div>
            <p class="field-hint">{{ t('admin.gameSystems.dialog.rulesHint') }}</p>
          </section>

          <div v-if="errorMsg" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="18px" />
            <span>{{ errorMsg }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="requestCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" :label="t('common.save')" :loading="saving" />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { EditorContent } from '@tiptap/vue-3';
import { useRichTextEditor } from 'src/composables/useRichTextEditor';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { GameSystemStore } from 'src/stores/gameSystem';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useSeuilConfirm } from 'src/composables/useSeuilConfirm';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';

const props = defineProps<{ system: GameSystemDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const store = GameSystemStore();
const titleId = `gs-${Math.random().toString(36).slice(2, 8)}`;

const URL_RE = /^https?:\/\/\S{1,490}$/i;

const form = ref({ description: props.system.description ?? '', iconUrl: props.system.iconUrl ?? '' });
const baseline = JSON.stringify(form.value);
let baselineHtml = '';
const saving = ref(false);
const errorMsg = ref('');
const previewBroken = ref(false);

const previewUrl = computed(() => {
  const v = form.value.iconUrl.trim();
  return URL_RE.test(v) ? v : '';
});
watch(previewUrl, () => { previewBroken.value = false; });

// Rules are prose: keep the spell checker on.
const rulesFocused = ref(false);
const { editor: rulesEditor, toolbarActions } = useRichTextEditor({
  headings: true,
  onFocus: () => { rulesFocused.value = true; },
  onBlur: () => { rulesFocused.value = false; },
});

// The editor instance appears once mounted: load the rules the first time it exists.
let rulesLoaded = false;
watch(rulesEditor, (ed) => {
  if (!ed || rulesLoaded) return;
  rulesLoaded = true;
  ed.commands.setContent(markdownToHtml(props.system.rulesContent));
  baselineHtml = ed.getHTML();
}, { immediate: true });

function isDirty(): boolean {
  return JSON.stringify(form.value) !== baseline || (rulesEditor.value?.getHTML() ?? '') !== baselineHtml;
}

const { confirm, open: confirming } = useSeuilConfirm();
async function requestCancel() {
  if (confirming.value) return;
  if (!isDirty()) { onDialogCancel(); return; }
  if (await confirm({
    title: t('common.discardTitle'),
    message: t('common.discardMsg'),
    confirmLabel: t('common.discardBtn'),
    cancelLabel: t('common.cancel'),
    danger: true,
  })) onDialogCancel();
}
// Quasar keeps Escape from a persistent dialog: ask the same question.
useEscapeToCancel(() => { void requestCancel(); }, () => confirming.value);

async function save() {
  errorMsg.value = '';
  saving.value = true;
  try {
    const s = props.system;
    const html = rulesEditor.value?.getHTML() ?? '';
    await store.update(s.id, {
      description: form.value.description.trim() || null,
      rulesContent: rulesEditor.value?.isEmpty ? null : html,
      iconUrl: form.value.iconUrl.trim() || null,
      configJson: s.configJson,
      isVisible: s.isVisible,
      isDeprecated: s.isDeprecated,
      sortOrder: s.sortOrder,
    });
    onDialogOK();
  } catch (error: unknown) {
    errorMsg.value = apiErrorMessage(error);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.field-group { display: flex; flex-direction: column; gap: 8px; }
.field-label { margin: 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.field-hint { margin: 0; font-size: 0.75rem; color: var(--sd-ink-muted); }
.field-warn { margin-top: -8px; font-size: 0.75rem; color: #FDE68A; }

.icon-row { display: flex; gap: 12px; align-items: flex-start; }
.icon-input { flex: 1; min-width: 0; }
.icon-preview {
  width: 44px; height: 40px; flex-shrink: 0; overflow: hidden; display: grid; place-items: center;
  border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.6); color: var(--sd-ink-muted);
}
.icon-preview img { width: 100%; height: 100%; object-fit: contain; }

/* Rules: a night sheet, gold when focused (as the chronology editor) */
.tiptap-wrapper { border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 4px; background: rgba(4, 8, 15, 0.6); transition: border-color 0.15s; }
.tiptap-wrapper:hover { border-color: rgba(253, 200, 0, 0.45); }
.tiptap-wrapper--focused, .tiptap-wrapper--focused:hover { border-color: var(--sd-gold); }
.tiptap-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 4px 8px; border-bottom: 1px solid var(--sd-line-soft); }
.toolbar-btn {
  width: 32px; height: 32px; display: grid; place-items: center;
  background: none; border: 0; border-radius: 4px; color: var(--sd-ink-muted); cursor: pointer;
}
.toolbar-btn:hover { color: var(--sd-gold); }
.toolbar-btn:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 1px; }
.toolbar-btn--active { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }
.tiptap-editor { max-height: 40vh; overflow-y: auto; }
.tiptap-editor :deep(.ProseMirror) { min-height: 200px; padding: 12px 16px; outline: none; color: var(--sd-ink); line-height: 1.6; }
.tiptap-editor :deep(.ProseMirror:focus),
.tiptap-editor :deep(.ProseMirror:focus-visible) { outline: none; box-shadow: none; }
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px; color: inherit; }
.tiptap-editor :deep(.ProseMirror h1),
.tiptap-editor :deep(.ProseMirror h2) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-ink); margin: 12px 0 6px; }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.4rem; }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.15rem; color: var(--sd-gold); }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 1.5rem; margin: 6px 0; }
.tiptap-editor :deep(.ProseMirror blockquote) { border-left: 2px solid var(--sd-gold-line); padding-left: 12px; color: var(--sd-ink-muted); margin: 8px 0; }
.tiptap-editor :deep(.ProseMirror hr) { border: 0; border-top: 1px solid var(--sd-line-soft); margin: 12px 0; }
</style>
