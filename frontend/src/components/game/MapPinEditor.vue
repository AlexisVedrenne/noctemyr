<template>
  <q-dialog v-model="open" persistent>
    <q-card class="pin-editor-card" dark>
      <!-- Header -->
      <q-card-section class="editor-header q-pb-none">
        <div class="text-subtitle1 text-accent">{{ isEdit ? 'Modifier l\'épingle' : 'Nouvelle épingle' }}</div>
        <q-btn flat round dense icon="close" color="grey-6" @click="onCancel" />
      </q-card-section>

      <q-separator dark class="q-mt-sm" />

      <!-- Body -->
      <q-card-section class="editor-body q-gutter-md">

        <!-- Titre -->
        <q-input
          v-model="form.title"
          label="Titre"
          placeholder="Nom de l'épingle..."
          dense outlined dark autofocus
          color="accent"
        >
          <template #prepend>
            <q-icon name="push_pin" color="accent" size="16px" />
          </template>
        </q-input>

                <!-- Folder -->
        <q-input
          v-model="form.folder"
          label="Dossier (optionnel)"
          placeholder="Ex: Villes, Donjons/Niveau 1..."
          dense outlined dark
          color="accent"
          clearable
        >
          <template #prepend>
            <q-icon name="folder" color="accent" size="16px" />
          </template>
        </q-input>

        <!-- Type selector -->
        <div>
          <div class="field-label q-mb-xs">Type de contenu</div>
          <div class="type-selector">
            <button
              type="button"
              class="type-btn"
              :class="{ 'type-btn--active': form.type === 'Text' }"
              @click="form.type = 'Text'"
            >
              <q-icon name="article" size="15px" />
              Texte
            </button>
            <button
              type="button"
              class="type-btn"
              :class="{ 'type-btn--active': form.type === 'Image' }"
              @click="form.type = 'Image'"
            >
              <q-icon name="image" size="15px" />
              Image
            </button>
            <button
              type="button"
              class="type-btn"
              :class="{ 'type-btn--active': form.type === 'PDF' }"
              @click="form.type = 'PDF'"
            >
              <q-icon name="picture_as_pdf" size="15px" />
              PDF
            </button>
          </div>
        </div>

        <!-- TipTap editor -->
        <template v-if="form.type === 'Text'">
          <div>
            <div class="field-label q-mb-xs">Contenu</div>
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
            <div class="field-label q-mb-xs">{{ form.type }}</div>
            <div class="upload-wrapper">
              <MediaUploader
                ref="mediaUploaderRef"
                :type-media="form.type == 'PDF' ? '.pdf' : 'image/*'"
                entity-type="MapPin"
                :media-id="form.mediaFileId"
                @update:media-id="form.mediaFileId = $event"
              />
            </div>
          </div>
        </template>

        <!-- Behavior section -->
        <div class="behavior-block">
          <div class="behavior-header">
            <q-icon name="tune" size="13px" style="color: #7a6050" />
            <span class="behavior-header-title">Comportement</span>
          </div>

          <div class="behavior-rows">
            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">Visible aux joueurs</div>
                <div class="behavior-row-desc">Les joueurs peuvent voir cette épingle</div>
              </div>
              <q-toggle v-model="form.isVisibleToPlayers" color="accent" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">Cliquable</div>
                <div class="behavior-row-desc">Ouvrir le contenu au clic</div>
              </div>
              <q-toggle v-model="form.isClickable" color="accent" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">Ramassable</div>
                <div class="behavior-row-desc">Les joueurs peuvent récupérer cet objet dans leur inventaire</div>
              </div>
              <q-toggle v-model="form.isPickupable" color="amber-6" dense />
            </div>

            <div class="behavior-row">
              <div class="behavior-row-info">
                <div class="behavior-row-name">Déclenchement à l'approche</div>
                <div class="behavior-row-desc">S'active quand un token s'approche</div>
              </div>
              <q-toggle v-model="form.triggerOnApproach" color="primary" dense />
            </div>
          </div>

          <!-- Trigger fields -->
          <div class="trigger-row">
            <q-input
              v-model.number="form.triggerRadius"
              label="Rayon (cases)"
              type="number" min="0.5" step="0.5"
              dense outlined dark color="accent"
              style="max-width: 140px"
            />
            <transition name="fade-slide">
              <q-input
                v-if="form.triggerOnApproach"
                v-model.number="form.triggerMaxCountInput"
                label="Max déclenchements"
                type="number" min="1"
                placeholder="∞ infini"
                dense outlined dark clearable color="accent"
                style="max-width: 200px"
              />
            </transition>
          </div>
        </div>

      </q-card-section>

      <!-- Footer -->
      <q-card-actions align="right" class="q-pt-none q-px-md q-pb-md">
        <q-btn flat label="Annuler" color="grey-6" no-caps :disable="saving" @click="onCancel" />
        <q-btn
          :label="isEdit ? 'Enregistrer' : 'Créer'"
          :icon="isEdit ? 'save' : 'add'"
          color="primary"
          no-caps
          :loading="saving"
          @click="onSubmit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount, computed } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import type { MapPinDto, CreateMapPinDto, UpdateMapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { MapPinStore } from 'src/stores/mapPin';
import MediaUploader from '../media/MediaUploader.vue';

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

// TipTap editor
const editor = useEditor({
  extensions: [StarterKit],
  content: '',
  editorProps: {
    attributes: { class: 'tiptap-content' },
  },
});

const toolbarActions = computed(() => [
  {
    icon: 'format_bold',
    label: 'Gras',
    active: () => editor.value?.isActive('bold'),
    command: () => editor.value?.chain().focus().toggleBold().run(),
  },
  {
    icon: 'format_italic',
    label: 'Italique',
    active: () => editor.value?.isActive('italic'),
    command: () => editor.value?.chain().focus().toggleItalic().run(),
  },
  {
    icon: 'format_list_bulleted',
    label: 'Liste',
    active: () => editor.value?.isActive('bulletList'),
    command: () => editor.value?.chain().focus().toggleBulletList().run(),
  },
  {
    icon: 'format_list_numbered',
    label: 'Liste numérotée',
    active: () => editor.value?.isActive('orderedList'),
    command: () => editor.value?.chain().focus().toggleOrderedList().run(),
  },
  {
    icon: 'format_quote',
    label: 'Citation',
    active: () => editor.value?.isActive('blockquote'),
    command: () => editor.value?.chain().focus().toggleBlockquote().run(),
  },
  {
    icon: 'horizontal_rule',
    label: 'Séparateur',
    active: () => false,
    command: () => editor.value?.chain().focus().setHorizontalRule().run(),
  },
]);

// Populate form when editing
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
        posX: props.pin.posX,
        posY: props.pin.posY,
        type: form.value.type,
        title: form.value.title || undefined,
        content,
        mediaFileId,
        isVisibleToPlayers: form.value.isVisibleToPlayers,
        isClickable: form.value.isClickable,
        isPickupable: form.value.isPickupable,
        triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius,
        folder: form.value.folder || undefined,
      };
      const updated = await pinStore.updatePinApi(props.pin.id, props.stageId, dto);
      if (updated) emit('updated', updated);
    } else {
      const pos = props.initialPos ?? { x: 0, y: 0 };
      const dto: CreateMapPinDto = {
        mapStageId: props.stageId,
        posX: pos.x,
        posY: pos.y,
        type: form.value.type,
        title: form.value.title || undefined,
        content,
        isVisibleToPlayers: form.value.isVisibleToPlayers,
        isClickable: form.value.isClickable,
        isPickupable: form.value.isPickupable,
        triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius,
        folder: form.value.folder || undefined,
      };
      const created = await pinStore.createPin(dto);
      if (!created) return;

      if (form.value.type === 'Image' || form.value.type === 'PDF') {
        const uploadedId = await mediaUploaderRef.value?.upload(created.id);
        if (uploadedId) {
          const updateDto: UpdateMapPinDto = {
            posX: created.posX,
            posY: created.posY,
            type: created.type,
            title: created.title ?? undefined,
            content: created.content ?? undefined,
            mediaFileId: uploadedId,
            isVisibleToPlayers: created.isVisibleToPlayers,
            isClickable: created.isClickable,
            isPickupable: created.isPickupable,
            triggerOnApproach: created.triggerOnApproach,
            triggerMaxCount: created.triggerMaxCount ?? undefined,
            triggerRadius: created.triggerRadius,
            folder: created.folder ?? undefined,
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
.pin-editor-card {
  min-width: 580px;
  max-width: 780px;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  /* q-card dark = rgba(25,15,8,0.6) + border orange via theme-dark.css */
}

.editor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.editor-body {
  flex: 1;
  overflow-y: auto;
}

.field-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}

/* Type selector */
.type-selector {
  display: flex;
  gap: 6px;
  padding: 4px;
  background: rgba(229, 91, 19, 0.04);
  border: 1px solid rgba(229, 91, 19, 0.1);
  border-radius: 8px;
}

.type-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 180ms ease;
  background: transparent;
  color: #9a8878;
}

.type-btn:hover {
  color: #c8b090;
  background: rgba(229, 91, 19, 0.06);
}

.type-btn--active {
  background: rgba(201, 162, 39, 0.12) !important;
  color: #c9a227 !important;
  border-color: rgba(201, 162, 39, 0.25) !important;
}

/* TipTap */
.tiptap-wrapper {
  border: 1px solid rgba(229, 91, 19, 0.15);
  border-radius: 8px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.2);
  transition: border-color 150ms ease;
}

.tiptap-wrapper:focus-within {
  border-color: rgba(201, 162, 39, 0.35);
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
}

.toolbar-btn:hover {
  background: rgba(229, 91, 19, 0.1);
  color: #d18a47;
}

.toolbar-btn--active {
  background: rgba(201, 162, 39, 0.15) !important;
  color: #c9a227 !important;
}

.tiptap-editor :deep(.ProseMirror) {
  min-height: 180px;
  padding: 12px 14px;
  outline: none;
  color: #d4c4b0;
  font-size: 14px;
  line-height: 1.65;
}

.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) {
  font-size: 1.4em; font-weight: 700; color: #f0e4d2; margin: 12px 0 6px;
}
.tiptap-editor :deep(.ProseMirror h2) {
  font-size: 1.2em; font-weight: 600; color: #e8d8c0; margin: 10px 0 5px;
}
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror li) { margin-bottom: 3px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(201, 162, 39, 0.4);
  padding-left: 14px;
  color: #8a7060;
  margin: 8px 0;
  font-style: italic;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(229, 91, 19, 0.15);
  margin: 14px 0;
}

/* Upload wrapper */
.upload-wrapper {
  background: rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(229, 91, 19, 0.1);
  border-radius: 8px;
  padding: 12px;
}

/* Behavior block */
.behavior-block {
  background: rgba(229, 91, 19, 0.03);
  border: 1px solid rgba(229, 91, 19, 0.1);
  border-radius: 10px;
  overflow: hidden;
}

.behavior-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-bottom: 1px solid rgba(229, 91, 19, 0.08);
}

.behavior-header-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9a8878;
}

.behavior-rows {
  display: flex;
  flex-direction: column;
}

.behavior-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 14px;
  border-bottom: 1px solid rgba(229, 91, 19, 0.06);
  transition: background 150ms ease;
}

.behavior-row:last-child { border-bottom: none; }

.behavior-row:hover {
  background: rgba(229, 91, 19, 0.03);
}

.behavior-row-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.behavior-row-name {
  font-size: 13px;
  font-weight: 500;
  color: #f0e4d2;
}

.behavior-row-desc {
  font-size: 11px;
  color: #9a8878;
}

.trigger-row {
  display: flex;
  gap: 12px;
  padding: 10px 14px;
  border-top: 1px solid rgba(229, 91, 19, 0.08);
  flex-wrap: wrap;
  align-items: flex-end;
}

/* Transitions */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}
.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
