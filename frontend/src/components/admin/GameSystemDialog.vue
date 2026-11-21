<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="gs-dialog">
      <q-form class="dialog-form" @submit="save">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon" aria-hidden="true"><q-icon name="mdi-dice-d20-outline" size="16px" /></div>
          <h2 class="header-title">{{ t('admin.gameSystems.dialog.title', { name: props.system.label }) }}</h2>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" :aria-label="t('common.close')" @click="requestCancel" />
        </div>

        <div class="dialog-body">
          <q-input
            v-model="form.description"
            :label="t('admin.gameSystems.dialog.description')"
            :hint="t('admin.gameSystems.dialog.descriptionHint')"
            type="textarea"
            outlined dark color="primary"
            autogrow
            class="dialog-input"
          />

          <div class="icon-row">
            <q-input
              v-model="form.iconUrl"
              :label="t('admin.gameSystems.dialog.iconUrl')"
              :hint="t('admin.gameSystems.dialog.iconHint')"
              outlined dense dark color="primary"
              class="dialog-input"
              :rules="[(v: string) => !v?.trim() || URL_RE.test(v.trim()) || t('admin.gameSystems.dialog.iconInvalid')]"
            >
              <template #prepend>
                <q-icon name="mdi-image-outline" color="primary" size="18px" />
              </template>
            </q-input>
            <div class="icon-preview" :aria-label="t('admin.gameSystems.dialog.iconPreview')" role="img">
              <img v-if="previewUrl && !previewBroken" :src="previewUrl" alt="" @error="previewBroken = true" />
              <q-icon v-else :name="previewBroken ? 'mdi-image-broken-variant' : 'mdi-dice-d20-outline'" size="24px" />
            </div>
          </div>
          <div v-if="previewBroken" class="field-warn">{{ t('admin.gameSystems.dialog.iconBroken') }}</div>

          <div class="rules-editor-wrap">
            <div class="rules-editor-label">{{ t('admin.gameSystems.dialog.rules') }}</div>
            <div v-if="rulesEditor" class="tiptap-toolbar">
              <button
                v-for="a in toolbarActions" :key="a.icon"
                type="button"
                class="toolbar-btn"
                :class="{ active: a.active?.() }"
                :title="a.label"
                :aria-label="a.label"
                @click="a.command()"
              >
                <q-icon :name="a.icon" size="15px" />
              </button>
            </div>
            <editor-content v-if="rulesEditor" :editor="rulesEditor" class="tiptap-editor" />
          </div>
          <div class="field-hint">{{ t('admin.gameSystems.dialog.rulesHint') }}</div>
        </div>

        <div v-if="errorMsg" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ errorMsg }}</span>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" @click="requestCancel">{{ t('common.cancel') }}</button>
          <q-btn type="submit" unelevated no-caps :label="t('common.save')" class="btn-submit" :loading="saving" />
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
import dialog from 'src/plugin/dialog';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';

const props = defineProps<{ system: GameSystemDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const store = GameSystemStore();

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
const { editor: rulesEditor, toolbarActions } = useRichTextEditor({ headings: true });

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

let confirming = false;
function requestCancel() {
  if (!isDirty()) { onDialogCancel(); return; }
  confirming = true;
  dialog.showDialog(t('common.discardTitle'), t('common.discardMsg'), t('common.discardBtn'), () => onDialogCancel(),
    undefined, undefined, () => { confirming = false; });
}
// Quasar keeps Escape from a persistent dialog: ask the same question.
useEscapeToCancel(requestCancel, () => confirming);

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
.gs-dialog {
  width: 680px; max-width: 96vw; max-height: 92vh;
  display: flex; flex-direction: column;
  background: rgba(20, 17, 56, 0.94);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.08);
  overflow: hidden; color: #EEF2FF;
}
.dialog-form { display: contents; }
.header-bar { height: 3px; background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%); flex-shrink: 0; }
.dialog-header {
  display: flex; align-items: center; gap: 10px; padding: 16px 20px;
  background: rgba(99,102,241,0.08); border-bottom: 1px solid rgba(167,139,250,0.12); flex-shrink: 0;
}
.header-icon {
  width: 30px; height: 30px; border-radius: 8px;
  background: rgba(99,102,241,0.15); border: 1px solid rgba(167,139,250,0.20);
  display: flex; align-items: center; justify-content: center; color: #A78BFA;
}
.header-title { flex: 1; margin: 0; font-family: 'Gloock', serif; font-size: 1rem; font-weight: 400; color: #EEF2FF; }
.dialog-body { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 14px; }

.icon-row { display: flex; gap: 12px; align-items: flex-start; }
.icon-preview {
  width: 44px; height: 40px; border-radius: 8px; flex-shrink: 0;
  border: 1px solid rgba(167,139,250,0.25); background: rgba(255,255,255,0.05);
  display: flex; align-items: center; justify-content: center; color: #A5B4FC; overflow: hidden;
}
.icon-preview img { width: 100%; height: 100%; object-fit: contain; }
.field-hint { font-family: 'Inter', sans-serif; font-size: 12px; color: #A5B4FC; margin-top: -6px; }
.field-warn { font-family: 'Inter', sans-serif; font-size: 12px; color: #FDE68A; margin-top: -8px; }

.dialog-input { flex: 1; min-width: 0; }
.dialog-input :deep(.q-field__control) { background: rgba(255,255,255,0.05); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167,139,250,0.20); border-radius: 8px; }
.dialog-input :deep(.q-field__label) { color: #A5B4FC; font-family: 'Inter', sans-serif; }
.dialog-input :deep(.q-field__native), .dialog-input :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
.dialog-input :deep(.q-field__messages) { color: #A5B4FC; }
.dialog-input :deep(.q-field--error .q-field__bottom) { color: #F87171; }

.rules-editor-wrap {
  display: flex; flex-direction: column;
  border: 1px solid rgba(167, 139, 250, 0.20); border-radius: 8px; overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
}
.rules-editor-label {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
  text-transform: uppercase; color: #A5B4FC;
  padding: 8px 12px 6px; border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.tiptap-toolbar {
  display: flex; flex-wrap: wrap; gap: 2px; padding: 6px 8px;
  background: rgba(99, 102, 241, 0.06); border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.toolbar-btn {
  width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
  border: none; border-radius: 6px; background: transparent; color: #A5B4FC; cursor: pointer;
  transition: background 120ms, color 120ms;
}
.toolbar-btn:hover { background: rgba(99, 102, 241, 0.15); color: #C4B5FD; }
.toolbar-btn:focus-visible { outline: 2px solid #A78BFA; outline-offset: 1px; }
.toolbar-btn.active { background: rgba(99, 102, 241, 0.25); color: #E0E7FF; }
.tiptap-editor { min-height: 200px; max-height: 40vh; overflow-y: auto; padding: 12px 14px; }
.tiptap-editor :deep(.ProseMirror) {
  outline: none; font-family: 'Inter', sans-serif; font-size: 14px; line-height: 1.6; color: #EEF2FF; min-height: 180px;
}
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 0.8em; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) { font-family: 'Gloock', serif; font-size: 1.25rem; color: #EEF2FF; margin: 0.8em 0 0.4em; }
.tiptap-editor :deep(.ProseMirror h2) { font-family: 'Gloock', serif; font-size: 1.05rem; color: #C4B5FD; margin: 0.7em 0 0.3em; }
.tiptap-editor :deep(.ProseMirror strong) { color: #EEF2FF; font-weight: 700; }
.tiptap-editor :deep(.ProseMirror em) { color: #FBBF24; font-style: italic; }
.tiptap-editor :deep(.ProseMirror ul), .tiptap-editor :deep(.ProseMirror ol) { padding-left: 1.5rem; margin: 0.5em 0; }
.tiptap-editor :deep(.ProseMirror li) { margin: 0.2em 0; }
.tiptap-editor :deep(.ProseMirror blockquote) { border-left: 3px solid rgba(99, 102, 241, 0.50); padding-left: 12px; color: #C7D2FE; margin: 0.6em 0; }
.tiptap-editor :deep(.ProseMirror hr) { border: none; border-top: 1px solid rgba(167, 139, 250, 0.20); margin: 1em 0; }

.dialog-error {
  margin: 0 16px 4px; flex-shrink: 0;
  display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 10px;
  background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(248, 113, 113, 0.35); color: #FECACA;
  font-family: 'Inter', sans-serif; font-size: 13px;
}
.dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 14px 20px; border-top: 1px solid rgba(167,139,250,0.10); flex-shrink: 0;
}
.btn-cancel {
  background: none; border: none; cursor: pointer;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #A5B4FC;
  padding: 8px 12px; border-radius: 6px; transition: color 150ms, background 150ms;
}
.btn-cancel:hover { color: #E0E7FF; background: rgba(255,255,255,0.05); }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-size: 13px !important; font-weight: 600 !important;
  padding: 6px 20px !important; border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.40) !important;
}
</style>
