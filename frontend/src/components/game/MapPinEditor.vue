<template>
  <q-dialog v-model="open" persistent>
    <div class="pin-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-map-marker-plus" size="16px" />
        </div>
        <div class="header-title">{{ isEdit ? $t('game.mapPinEditor.titleEdit') : $t('game.mapPinEditor.titleCreate') }}</div>
        <button class="header-close" @click="onCancel">
          <q-icon name="mdi-close" size="16px" />
        </button>
      </div>

      <!-- Body -->
      <div class="dialog-body">

        <!-- Titre -->
        <q-input
          v-model="form.title"
          :label="$t('game.mapPinEditor.titleLabel')"
          :placeholder="$t('game.mapPinEditor.titlePlaceholder')"
          outlined dense dark autofocus color="primary"
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-map-marker-outline" color="primary" size="16px" />
          </template>
        </q-input>

        <!-- Dossier -->
        <q-input
          v-model="form.folder"
          :label="$t('game.mapPinEditor.folderLabel')"
          :placeholder="$t('game.mapPinEditor.folderPlaceholder')"
          outlined dense dark color="primary"
          clearable
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-folder-outline" color="primary" size="16px" />
          </template>
        </q-input>

        <!-- Type selector -->
        <div>
          <div class="field-label">{{ $t('game.mapPinEditor.contentTypeLabel') }}</div>
          <div class="type-selector">
            <button type="button" class="type-btn" :class="{ 'type-btn--active': form.type === 'Text' }" @click="form.type = 'Text'">
              <q-icon name="mdi-text-box-outline" size="15px" />
              {{ $t('game.mapPinEditor.typeText') }}
            </button>
            <button type="button" class="type-btn" :class="{ 'type-btn--active': form.type === 'Image' }" @click="form.type = 'Image'">
              <q-icon name="mdi-image-outline" size="15px" />
              {{ $t('game.mapPinEditor.typeImage') }}
            </button>
            <button type="button" class="type-btn" :class="{ 'type-btn--active': form.type === 'PDF' }" @click="form.type = 'PDF'">
              <q-icon name="mdi-file-pdf-box" size="15px" />
              {{ $t('game.mapPinEditor.typePdf') }}
            </button>
          </div>
        </div>

        <!-- TipTap editor -->
        <template v-if="form.type === 'Text'">
          <div>
            <div class="field-label">{{ $t('game.mapPinEditor.contentLabel') }}</div>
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
        </template>

        <!-- Image / PDF uploader -->
        <template v-else>
          <div>
            <div class="field-label">{{ form.type }}</div>
            <div class="upload-wrapper">
              <MediaUploader
                ref="mediaUploaderRef"
                :type-media="form.type === 'PDF' ? '.pdf' : 'image/*'"
                entity-type="MapPin"
                :media-id="form.mediaFileId"
                @update:media-id="form.mediaFileId = $event"
              />
            </div>
          </div>
        </template>

        <!-- Comportement -->
        <div class="behavior-block">
          <div class="behavior-header">
            <q-icon name="mdi-tune-variant" size="13px" class="behavior-header-icon" />
            <span class="behavior-header-title">{{ $t('game.mapPinEditor.behaviorLabel') }}</span>
          </div>

          <div class="behavior-rows">
            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">{{ $t('game.mapPinEditor.visibleName') }}</div>
                <div class="behavior-row-desc">{{ $t('game.mapPinEditor.visibleDesc') }}</div>
              </div>
              <q-toggle v-model="form.isVisibleToPlayers" color="primary" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">{{ $t('game.mapPinEditor.clickableName') }}</div>
                <div class="behavior-row-desc">{{ $t('game.mapPinEditor.clickableDesc') }}</div>
              </div>
              <q-toggle v-model="form.isClickable" color="primary" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">{{ $t('game.mapPinEditor.pickupName') }}</div>
                <div class="behavior-row-desc">{{ $t('game.mapPinEditor.pickupDesc') }}</div>
              </div>
              <q-toggle v-model="form.isPickupable" color="amber-5" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">{{ $t('game.mapPinEditor.approachName') }}</div>
                <div class="behavior-row-desc">{{ $t('game.mapPinEditor.approachDesc') }}</div>
              </div>
              <q-toggle v-model="form.triggerOnApproach" color="primary" dense />
            </div>
          </div>

          <div class="trigger-row">
            <q-input
              v-model.number="form.triggerRadius"
              :label="$t('game.mapPinEditor.radiusLabel')"
              type="number" min="0.5" step="0.5"
              outlined dense dark color="primary"
              class="dialog-input trigger-input"
            />
            <transition name="fade-slide">
              <q-input
                v-if="form.triggerOnApproach"
                v-model.number="form.triggerMaxCountInput"
                :label="$t('game.mapPinEditor.maxTriggerLabel')"
                type="number" min="1"
                :placeholder="$t('game.mapPinEditor.maxTriggerPlaceholder')"
                outlined dense dark clearable color="primary"
                class="dialog-input trigger-input"
              />
            </transition>
          </div>
        </div>

      </div>

      <!-- Footer -->
      <div class="dialog-footer">
        <button type="button" class="btn-cancel" :disabled="saving" @click="onCancel">
          {{ $t('common.cancel') }}
        </button>
        <q-btn
          :label="isEdit ? $t('game.mapPinEditor.saveBtn') : $t('game.mapPinEditor.createBtn')"
          no-caps
          :loading="saving"
          class="btn-submit"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import type { MapPinDto, CreateMapPinDto, UpdateMapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import MediaUploader from '../media/MediaUploader.vue';

const { t } = useI18n();

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

const open = defineModel<boolean>({ default: false });

const props = defineProps<{
  stageId: string;
  pin?: MapPinDto | null;
  initialPos?: { x: number; y: number };
}>();

const emit = defineEmits<{
  (e: 'created', pin: MapPinDto): void;
  (e: 'updated', pin: MapPinDto): void;
}>();

const pinStore = MapPinStore();
const saving = ref(false);
const isEdit = computed(() => !!props.pin);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const form = ref({
  title: '',
  type: 'Text' as 'Text' | 'Image' | 'PDF',
  mediaFileId: undefined as string | undefined,
  isVisibleToPlayers: false,
  isClickable: true,
  isPickupable: false,
  triggerOnApproach: false,
  triggerRadius: 2,
  triggerMaxCountInput: undefined as number | undefined,
  folder: undefined as string | undefined,
});

const editor = useEditor({
  extensions: [StarterKit],
  content: '',
  editorProps: {
    attributes: { class: 'tiptap-content' },
  },
});

const toolbarActions = computed(() => [
  {
    icon: 'mdi-format-bold',
    label: t('game.journalPanel.toolbar.bold'),
    active: () => editor.value?.isActive('bold'),
    command: () => editor.value?.chain().focus().toggleBold().run(),
  },
  {
    icon: 'mdi-format-italic',
    label: t('game.journalPanel.toolbar.italic'),
    active: () => editor.value?.isActive('italic'),
    command: () => editor.value?.chain().focus().toggleItalic().run(),
  },
  {
    icon: 'mdi-format-list-bulleted',
    label: t('game.journalPanel.toolbar.list'),
    active: () => editor.value?.isActive('bulletList'),
    command: () => editor.value?.chain().focus().toggleBulletList().run(),
  },
  {
    icon: 'mdi-format-list-numbered',
    label: t('game.journalPanel.toolbar.orderedList'),
    active: () => editor.value?.isActive('orderedList'),
    command: () => editor.value?.chain().focus().toggleOrderedList().run(),
  },
  {
    icon: 'mdi-format-quote-close',
    label: t('game.journalPanel.toolbar.blockquote'),
    active: () => editor.value?.isActive('blockquote'),
    command: () => editor.value?.chain().focus().toggleBlockquote().run(),
  },
  {
    icon: 'mdi-minus',
    label: t('game.journalPanel.toolbar.hr'),
    active: () => false,
    command: () => editor.value?.chain().focus().setHorizontalRule().run(),
  },
]);

watch(
  () => props.pin,
  (pin) => {
    if (pin) {
      form.value = {
        title: pin.title ?? '',
        type: pin.type,
        mediaFileId: pin.mediaFileId,
        isVisibleToPlayers: pin.isVisibleToPlayers,
        isClickable: pin.isClickable,
        isPickupable: pin.isPickupable,
        triggerOnApproach: pin.triggerOnApproach,
        triggerRadius: pin.triggerRadius,
        triggerMaxCountInput: pin.triggerMaxCount ?? undefined,
        folder: pin.folder ?? undefined,
      };
      editor.value?.commands.setContent(pin.content ?? '');
    } else {
      resetForm();
    }
  },
  { immediate: true },
);

function resetForm() {
  form.value = {
    title: '',
    type: 'Text',
    mediaFileId: undefined,
    isVisibleToPlayers: false,
    isClickable: true,
    isPickupable: false,
    triggerOnApproach: false,
    triggerRadius: 2,
    triggerMaxCountInput: undefined,
    folder: undefined,
  };
  editor.value?.commands.clearContent();
}

async function onSubmit() {
  saving.value = true;
  try {
    const content = form.value.type === 'Text' ? (editor.value?.getHTML() ?? '') : undefined;

    if (isEdit.value && props.pin) {
      const uploadedId = await mediaUploaderRef.value?.upload(props.pin.id);
      const mediaFileId = uploadedId ?? form.value.mediaFileId;
      const dto: UpdateMapPinDto = {
        posX: props.pin.posX, posY: props.pin.posY,
        type: form.value.type, title: form.value.title || undefined, content, mediaFileId,
        isVisibleToPlayers: form.value.isVisibleToPlayers, isClickable: form.value.isClickable,
        isPickupable: form.value.isPickupable, triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius, folder: form.value.folder || undefined,
      };
      const updated = await pinStore.updatePinApi(props.pin.id, props.stageId, dto);
      if (updated) emit('updated', updated);
    } else {
      const pos = props.initialPos ?? { x: 0, y: 0 };
      const dto: CreateMapPinDto = {
        mapStageId: props.stageId, posX: pos.x, posY: pos.y,
        type: form.value.type, title: form.value.title || undefined, content,
        isVisibleToPlayers: form.value.isVisibleToPlayers, isClickable: form.value.isClickable,
        isPickupable: form.value.isPickupable, triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius, folder: form.value.folder || undefined,
      };
      const created = await pinStore.createPin(dto);
      if (!created) return;

      if (form.value.type === 'Image' || form.value.type === 'PDF') {
        const uploadedId = await mediaUploaderRef.value?.upload(created.id);
        if (uploadedId) {
          const updateDto: UpdateMapPinDto = {
            posX: created.posX, posY: created.posY, type: created.type,
            title: created.title ?? undefined, content: created.content ?? undefined,
            mediaFileId: uploadedId, isVisibleToPlayers: created.isVisibleToPlayers,
            isClickable: created.isClickable, isPickupable: created.isPickupable,
            triggerOnApproach: created.triggerOnApproach,
            triggerMaxCount: created.triggerMaxCount ?? undefined,
            triggerRadius: created.triggerRadius, folder: created.folder ?? undefined,
          };
          const updated = await pinStore.updatePinApi(created.id, props.stageId, updateDto);
          emit('created', updated ?? created);
          open.value = false;
          return;
        }
      }
      emit('created', created);
    }
    open.value = false;
  } finally {
    saving.value = false;
  }
}

function onCancel() {
  resetForm();
  open.value = false;
}

onBeforeUnmount(() => {
  editor.value?.destroy();
});
</script>

<style scoped>
/* ─── Dialog container ───────────────────────────────── */
.pin-dialog {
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

/* ─── Header ─────────────────────────────────────────── */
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
  flex-shrink: 0;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.header-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.header-close:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }

/* ─── Body ───────────────────────────────────────────── */
.dialog-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  max-height: calc(90vh - 135px);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.dialog-body::-webkit-scrollbar { width: 4px; }
.dialog-body::-webkit-scrollbar-track { background: transparent; }
.dialog-body::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.18); border-radius: 4px; }

/* ─── Field label ────────────────────────────────────── */
.field-label {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.55);
  margin-bottom: 8px;
}

/* ─── Type selector ──────────────────────────────────── */
.type-selector {
  display: flex;
  gap: 6px;
  padding: 4px;
  background: rgba(99, 102, 241, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.14);
  border-radius: 10px;
}

.type-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 7px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms ease;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
}
.type-btn:hover {
  color: rgba(165, 180, 252, 0.80);
  background: rgba(99, 102, 241, 0.08);
}
.type-btn--active {
  background: rgba(99, 102, 241, 0.18) !important;
  color: #818CF8 !important;
  border-color: rgba(99, 102, 241, 0.35) !important;
}

/* ─── TipTap ─────────────────────────────────────────── */
.tiptap-wrapper {
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
  transition: border-color 150ms;
}
.tiptap-wrapper:focus-within {
  border-color: rgba(99, 102, 241, 0.50);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.10);
}

.tiptap-toolbar {
  display: flex;
  gap: 2px;
  padding: 6px 8px;
  background: rgba(99, 102, 241, 0.05);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-wrap: wrap;
}

.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.toolbar-btn:hover { background: rgba(99, 102, 241, 0.15); color: #A5B4FC; }
.toolbar-btn--active { background: rgba(99, 102, 241, 0.22) !important; color: #818CF8 !important; }

.tiptap-editor :deep(.ProseMirror) {
  min-height: 160px;
  padding: 12px 14px;
  outline: none;
  color: rgba(238, 242, 255, 0.90);
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  line-height: 1.65;
}
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.4em; font-weight: 700; color: #EEF2FF; margin: 12px 0 6px; }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.2em; font-weight: 600; color: #EEF2FF; margin: 10px 0 5px; }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(167, 139, 250, 0.40);
  padding-left: 14px;
  color: rgba(165, 180, 252, 0.70);
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(167, 139, 250, 0.15);
  margin: 14px 0;
}
.tiptap-editor :deep(.ProseMirror p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  color: rgba(165, 180, 252, 0.25);
  pointer-events: none;
  float: left;
  height: 0;
}

/* ─── Upload wrapper ─────────────────────────────────── */
.upload-wrapper {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(167, 139, 250, 0.14);
  border-radius: 10px;
  padding: 12px;
}

/* ─── Behavior block ─────────────────────────────────── */
.behavior-block {
  background: rgba(99, 102, 241, 0.04);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 12px;
}

.behavior-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.08);
}
.behavior-header-icon { color: rgba(165, 180, 252, 0.50); }
.behavior-header-title {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.50);
}

.behavior-rows { display: flex; flex-direction: column; }

.behavior-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.06);
  transition: background 150ms;
}
.behavior-row:last-child { border-bottom: none; }
.behavior-row:hover { background: rgba(99, 102, 241, 0.05); }

.behavior-row-info { display: flex; flex-direction: column; gap: 2px; }
.behavior-row-name {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}
.behavior-row-desc {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: rgba(165, 180, 252, 0.45);
}

.trigger-row {
  display: flex;
  gap: 12px;
  padding: 12px 14px;
  border-top: 1px solid rgba(167, 139, 250, 0.08);
  flex-wrap: wrap;
  align-items: flex-end;
}
.trigger-input { max-width: 180px; }

/* ─── Footer ─────────────────────────────────────────── */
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
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover:not([disabled]) { color: rgba(165, 180, 252, 0.90); background: rgba(255, 255, 255, 0.05); }
.btn-cancel[disabled] { opacity: 0.4; cursor: not-allowed; }

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}

/* ─── Transitions ────────────────────────────────────── */
.fade-slide-enter-active, .fade-slide-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}
.fade-slide-enter-from, .fade-slide-leave-to { opacity: 0; transform: translateY(-4px); }

/* ─── Input overrides ────────────────────────────────── */
.dialog-input {
  :deep(.q-field__control) { background: rgba(255, 255, 255, 0.05); border-radius: 8px; }
  :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167, 139, 250, 0.20); border-radius: 8px; }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}
</style>
