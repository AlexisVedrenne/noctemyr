<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--wide pin-editor" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="isEdit ? $t('game.mapPinEditor.titleEdit') : $t('game.mapPinEditor.titleCreate')"
        :subtitle="$t('game.mapPinEditor.subtitle')"
        icon="mdi-map-marker-plus-outline"
        :title-id="titleId"
        @close="onCancel"
      />

      <div class="seuil-dialog-body">
        <div class="pe-two">
          <q-input
            v-model="form.title"
            :label="$t('game.mapPinEditor.titleLabel')"
            :placeholder="$t('game.mapPinEditor.titlePlaceholder')"
            outlined dense stack-label autofocus
          >
            <template #prepend><q-icon name="mdi-map-marker-outline" size="18px" /></template>
          </q-input>

          <!-- Folder: the ones already used on this level are offered, a new name can still be typed -->
          <q-select
            :model-value="form.folder ?? null"
            :options="folderOptions"
            :label="$t('game.mapPinEditor.folderLabel')"
            :placeholder="form.folder ? undefined : $t('game.mapPinEditor.folderPlaceholder')"
            :hint="$t('game.mapPinEditor.folderHint')"
            outlined dense stack-label clearable
            use-input fill-input hide-selected
            input-debounce="0"
            popup-content-class="sg-pop"
            @filter="filterFolders"
            @input-value="(v: string) => { form.folder = v || undefined; }"
            @update:model-value="(v: string | null) => { form.folder = v || undefined; }"
          >
            <template #prepend><q-icon name="mdi-folder-outline" size="18px" /></template>
          </q-select>
        </div>

        <!-- Content type -->
        <div class="form-section">
          <span class="field-label">{{ $t('game.mapPinEditor.contentTypeLabel') }}</span>
          <div class="pe-types" role="radiogroup" :aria-label="$t('game.mapPinEditor.contentTypeLabel')">
            <button
              v-for="ty in TYPES"
              :key="ty.value"
              type="button"
              role="radio"
              class="pe-type"
              :class="{ 'pe-type--on': form.type === ty.value }"
              :aria-checked="form.type === ty.value"
              @click="form.type = ty.value"
            >
              <q-icon :name="ty.icon" size="18px" />{{ $t(ty.label) }}
            </button>
          </div>
        </div>

        <!-- Text -->
        <div v-if="form.type === 'Text'" class="form-section">
          <span class="field-label">{{ $t('game.mapPinEditor.contentLabel') }}</span>
          <div class="pe-editor">
            <div v-if="editor" class="pe-toolbar">
              <button
                v-for="action in toolbarActions"
                :key="action.icon"
                type="button"
                class="pe-tool"
                :class="{ 'pe-tool--on': action.active?.() }"
                :aria-label="action.label"
                :title="action.label"
                @click="action.command()"
              >
                <q-icon :name="action.icon" size="16px" />
              </button>
            </div>
            <editor-content v-if="editor" :editor="editor" class="pe-content" />
          </div>
        </div>

        <!-- Image / PDF -->
        <div v-else class="form-section">
          <span class="field-label">{{ form.type === 'PDF' ? $t('game.mapPinEditor.typePdf') : $t('game.mapPinEditor.typeImage') }}</span>
          <div class="pe-upload">
            <MediaUploader
              ref="mediaUploaderRef"
              :type-media="form.type === 'PDF' ? '.pdf' : 'image/*'"
              entity-type="MapPin"
              :media-id="form.mediaFileId"
              @update:media-id="form.mediaFileId = $event"
            />
          </div>
        </div>

        <!-- Behaviour -->
        <section class="seuil-dialog-section pe-behavior">
          <h3 class="seuil-dialog-section-title">{{ $t('game.mapPinEditor.behaviorLabel') }}</h3>
          <label v-for="row in BEHAVIOR" :key="row.key" class="toggle-row">
            <span class="pe-row-text">
              <span class="field-label">{{ $t(row.name) }}</span>
              <span class="field-hint">{{ $t(row.desc) }}</span>
            </span>
            <q-toggle v-model="form[row.key]" dense />
          </label>

          <div class="pe-two">
            <q-input
              v-model.number="form.triggerRadius"
              :label="$t('game.mapPinEditor.radiusLabel')"
              type="number" min="0.5" step="0.5"
              outlined dense stack-label
            />
            <q-input
              v-if="form.triggerOnApproach"
              v-model.number="form.triggerMaxCountInput"
              :label="$t('game.mapPinEditor.maxTriggerLabel')"
              type="number" min="1"
              :placeholder="$t('game.mapPinEditor.maxTriggerPlaceholder')"
              outlined dense stack-label clearable
            />
          </div>
        </section>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" :disable="saving" @click="onCancel" />
        <q-btn
          unelevated no-caps
          class="seuil-dialog-ok"
          :icon="isEdit ? 'mdi-content-save-outline' : 'mdi-plus'"
          :label="isEdit ? $t('game.mapPinEditor.saveBtn') : $t('game.mapPinEditor.createBtn')"
          :loading="saving"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch, computed, onBeforeUnmount } from 'vue';
import { EditorContent } from '@tiptap/vue-3';
import { useRichTextEditor } from 'src/composables/ui/useRichTextEditor';
import type { MapPinDto, CreateMapPinDto, UpdateMapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import MediaUploader from '../../media/MediaUploader.vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';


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
const titleId = `pe-${Math.random().toString(36).slice(2, 8)}`;

const TYPES = [
  { value: 'Text' as const, icon: 'mdi-text-box-outline', label: 'game.mapPinEditor.typeText' },
  { value: 'Image' as const, icon: 'mdi-image-outline', label: 'game.mapPinEditor.typeImage' },
  { value: 'PDF' as const, icon: 'mdi-file-pdf-box', label: 'game.mapPinEditor.typePdf' },
];
const BEHAVIOR = [
  { key: 'isVisibleToPlayers' as const, name: 'game.mapPinEditor.visibleName', desc: 'game.mapPinEditor.visibleDesc' },
  { key: 'isClickable' as const, name: 'game.mapPinEditor.clickableName', desc: 'game.mapPinEditor.clickableDesc' },
  { key: 'isPickupable' as const, name: 'game.mapPinEditor.pickupName', desc: 'game.mapPinEditor.pickupDesc' },
  { key: 'triggerOnApproach' as const, name: 'game.mapPinEditor.approachName', desc: 'game.mapPinEditor.approachDesc' },
];

// Folders already used on this level, offered while typing (avoids "Tresor" next to "Trésor").
const stageFolders = computed(() =>
  [...new Set(pinStore.getPinsByStage(props.stageId).map((p) => p.folder).filter((f): f is string => !!f))]
    .sort((a, b) => a.localeCompare(b)),
);
const folderOptions = ref<string[]>([]);
function filterFolders(val: string, update: (fn: () => void) => void) {
  update(() => {
    const q = val.toLowerCase().trim();
    folderOptions.value = q ? stageFolders.value.filter((f) => f.toLowerCase().includes(q)) : stageFolders.value;
  });
}

// `persistent` swallows Escape: close by hand while the editor is open.
function onEscapeKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !open.value || saving.value) return;
  // A list is open (folder suggestions): Quasar closes it, the editor stays.
  if (document.querySelector('.q-menu')) return;
  e.preventDefault();
  e.stopPropagation();
  onCancel();
}
watch(open, (isOpen) => {
  if (isOpen) window.addEventListener('keydown', onEscapeKey, true);
  else window.removeEventListener('keydown', onEscapeKey, true);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onEscapeKey, true));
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

const { editor, toolbarActions } = useRichTextEditor({ mdiIcons: true });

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

</script>

<style scoped lang="scss">
@use '../../map/stage-config/stage-form.scss';

.pe-two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
@media (max-width: 560px) { .pe-two { grid-template-columns: 1fr; } }

.pe-types { display: flex; gap: 6px; flex-wrap: wrap; }
.pe-type {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px 0 10px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  color: var(--sd-ink-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  transition: color 0.12s, border-color 0.12s;

  &:hover { color: var(--sd-ink); border-color: rgba(253, 200, 0, 0.45); }
  &.pe-type--on { color: var(--sd-gold); border-color: var(--sd-gold); }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}

/* Rich text editor */
.pe-editor {
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.6);
  overflow: hidden;
  transition: border-color 0.12s;

  &:focus-within { border-color: var(--sd-gold); }
}
.pe-toolbar { display: flex; flex-wrap: wrap; gap: 2px; padding: 4px 6px; border-bottom: 1px solid var(--sd-line-soft); }
.pe-tool {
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
  &.pe-tool--on { color: var(--sd-gold); background: rgba(253, 200, 0, 0.1); }
}
.pe-content :deep(.ProseMirror) {
  min-height: 160px;
  padding: 12px 14px;
  outline: none;
  color: var(--sd-ink);
  font-size: 0.875rem;
  line-height: 1.65;
}
.pe-content :deep(.ProseMirror p) { margin: 0 0 8px; }
.pe-content :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.pe-content :deep(.ProseMirror h1),
.pe-content :deep(.ProseMirror h2),
.pe-content :deep(.ProseMirror h3) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-gold); margin: 12px 0 6px; }
.pe-content :deep(.ProseMirror ul),
.pe-content :deep(.ProseMirror ol) { padding-left: 20px; }
.pe-content :deep(.ProseMirror blockquote) { margin: 8px 0; padding-left: 14px; border-left: 3px solid var(--sd-gold-line); color: var(--sd-ink-muted); font-style: italic; }
.pe-content :deep(.ProseMirror hr) { border: 0; border-top: 1px solid var(--sd-line); margin: 14px 0; }
.pe-content :deep(.ProseMirror p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  color: var(--sd-ink-muted);
  pointer-events: none;
}

.pe-upload { padding: 12px; border: 1px dashed var(--sd-gold-line); border-radius: 6px; background: rgba(4, 8, 15, 0.35); }

.pe-behavior { display: flex; flex-direction: column; gap: 8px; }
.toggle-row { cursor: pointer; }
.pe-row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
</style>
