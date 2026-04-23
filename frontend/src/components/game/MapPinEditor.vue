<template>
  <q-dialog v-model="open" persistent>
    <q-card style="min-width: 600px; max-width: 800px; width: 100%" dark>
      <q-card-section class="row items-center">
        <div class="text-h6">{{ isEdit ? 'Modifier l\'épingle' : 'Nouvelle épingle' }}</div>
        <q-space />
        <q-btn flat round dense icon="close" @click="onCancel" />
      </q-card-section>

      <q-separator dark />

      <q-card-section class="q-gutter-sm">
        <!-- Titre -->
        <q-input
          v-model="form.title"
          label="Titre"
          dense
          outlined
          dark
          autofocus
        />

        <!-- Type -->
        <q-btn-toggle
          v-model="form.type"
          :options="[{ label: 'Texte', value: 'Text' }, { label: 'Image', value: 'Image' }]"
          dense
          no-caps
          unelevated
          color="primary"
          text-color="white"
          toggle-color="primary"
          class="q-mb-sm"
        />

        <!-- Contenu texte — TipTap -->
        <template v-if="form.type === 'Text'">
          <div class="tiptap-editor-wrapper">
            <!-- Toolbar -->
            <div v-if="editor" class="tiptap-toolbar row no-wrap q-gutter-xs q-pa-xs">
              <q-btn
                v-for="action in toolbarActions"
                :key="action.icon"
                flat dense round size="sm"
                :icon="action.icon"
                :color="action.active?.() ? 'primary' : 'grey-5'"
                @click="action.command()"
              >
                <q-tooltip>{{ action.label }}</q-tooltip>
              </q-btn>
            </div>
            <editor-content v-if="editor" :editor="editor" class="tiptap-editor" />
          </div>
        </template>

        <!-- Contenu image -->
        <template v-else>
          <MediaUploader
            ref="mediaUploaderRef"
            entity-type="MapPin"
            :media-id="form.mediaFileId"
            @update:media-id="form.mediaFileId = $event"
          />
        </template>

        <q-separator dark class="q-my-sm" />

        <!-- Visibilité & comportement -->
        <div class="text-caption text-grey-5 q-mb-xs">Comportement</div>
        <div class="row q-gutter-md">
          <q-toggle v-model="form.isVisibleToPlayers" label="Visible joueurs" dense dark />
          <q-toggle v-model="form.isClickable" label="Cliquable" dense dark />
          <q-toggle v-model="form.triggerOnApproach" label="Déclenchement à l'approche" dense dark />
        </div>

        <div class="row q-gutter-md items-end q-mt-xs">
          <q-input
            v-model.number="form.triggerRadius"
            label="Rayon (cases)"
            type="number"
            min="0.5"
            step="0.5"
            dense
            outlined
            dark
            style="max-width: 160px"
          />
          <q-input
            v-if="form.triggerOnApproach"
            v-model.number="form.triggerMaxCountInput"
            label="Max déclenchements (vide = infini)"
            type="number"
            min="1"
            dense
            outlined
            dark
            clearable
            style="max-width: 220px"
          />
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="Annuler" @click="onCancel" />
        <q-btn
          color="primary"
          no-caps
          :label="isEdit ? 'Enregistrer' : 'Créer'"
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
  type: 'Text' as 'Text' | 'Image',
  mediaFileId: undefined as string | undefined,
  isVisibleToPlayers: false,
  isClickable: true,
  triggerOnApproach: false,
  triggerRadius: 2,
  triggerMaxCountInput: undefined as number | undefined,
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
        triggerOnApproach: pin.triggerOnApproach,
        triggerRadius: pin.triggerRadius,
        triggerMaxCountInput: pin.triggerMaxCount ?? undefined,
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
    triggerOnApproach: false,
    triggerRadius: 2,
    triggerMaxCountInput: undefined,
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
        triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius,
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
        triggerOnApproach: form.value.triggerOnApproach,
        triggerMaxCount: form.value.triggerMaxCountInput ?? undefined,
        triggerRadius: form.value.triggerRadius,
      };
      const created = await pinStore.createPin(dto);
      if (!created) return;

      if (form.value.type === 'Image') {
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
            triggerOnApproach: created.triggerOnApproach,
            triggerMaxCount: created.triggerMaxCount ?? undefined,
            triggerRadius: created.triggerRadius,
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
.tiptap-editor-wrapper {
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 4px;
  overflow: hidden;
}
.tiptap-toolbar {
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.tiptap-editor :deep(.ProseMirror) {
  min-height: 200px;
  padding: 12px;
  outline: none;
  color: #e0e0e0;
  font-size: 14px;
  line-height: 1.6;
}
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 8px 0; }
.tiptap-editor :deep(.ProseMirror h1) { font-size: 1.5em; margin: 12px 0 6px; }
.tiptap-editor :deep(.ProseMirror h2) { font-size: 1.25em; margin: 10px 0 5px; }
.tiptap-editor :deep(.ProseMirror ul, .ProseMirror ol) { padding-left: 20px; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(255,255,255,0.2);
  padding-left: 12px;
  color: #9e9e9e;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(255,255,255,0.15);
  margin: 12px 0;
}
</style>
