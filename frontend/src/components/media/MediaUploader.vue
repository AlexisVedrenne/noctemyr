<template>
  <div>
    <!-- Preview fichier en attente -->
    <q-card v-if="pendingPreviewUrl" dark flat bordered class="q-mb-sm ">
      <div class="row justify-center q-my-md">
        <q-img :src="pendingPreviewUrl"  width="10rem" class="bg-grey-9" />
      </div>
       <div class="text-caption text-grey-5 q-px-sm q-pb-xs text-center">Aperçu — pas encore sauvegardé</div>
    </q-card>

    <!-- Image déjà enregistrée -->
    <q-card v-else-if="currentMediaId" dark flat bordered class="q-mb-sm">
      <div class="row justify-center q-my-md">
        <q-img
          :src="`${api.defaults.baseURL}/media/file/${currentMediaId}?thumbnail=true`"
          width="10rem"
          class="bg-grey-9"
        />
      </div>
      <q-menu context-menu>
        <q-list dense>
          <q-item clickable v-close-popup @click="onDeleteFile">
            <q-item-section avatar><q-icon name="delete" /></q-item-section>
            <q-item-section>Supprimer</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </q-card>

    <q-file
      v-model="pendingFile"
      :label="currentMediaId ? 'Remplacer l\'image' : 'Choisir une image'"
      accept="image/*"
      outlined
      dense
      dark
      clearable
    >
      <template #prepend>
        <q-icon name="image" />
      </template>
    </q-file>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { MediaStore } from 'src/stores/media';
import { api } from 'src/boot/axios';
import dialog from 'src/plugin/dialog';
import loading from 'src/plugin/loading';

const props = defineProps<{
  entityType: string;
  mediaId?: string | undefined;
}>();

const emit = defineEmits<{
  (e: 'update:mediaId', value: string | undefined): void;
}>();

const mediaStore = MediaStore();
const pendingFile = ref<File | null>(null);
const currentMediaId = ref<string | undefined>(props.mediaId);
const pendingPreviewUrl = computed(() =>
  pendingFile.value ? URL.createObjectURL(pendingFile.value) : null
);

watch(() => props.mediaId, (v) => { currentMediaId.value = v; });

async function upload(entityId: string): Promise<string | undefined> {
  if (!pendingFile.value) return undefined;
  const result = await mediaStore.uploadLinkedFile(pendingFile.value, entityId, props.entityType);
  if (result) {
    currentMediaId.value = result.id;
    pendingFile.value = null;
    return result.id;
  }
  return undefined;
}

function onDeleteFile() {
  if (!currentMediaId.value) return;
  const id = currentMediaId.value;
  dialog.showDialog(
    'Attention',
    'Vous êtes sur de vouloir supprimer le fichier',
    'Confirmer et supprimer',
    async () => {
      try {
        loading.showLoading('Suppression du fichier');
        await mediaStore.deleteFile(id);
        currentMediaId.value = undefined;
        emit('update:mediaId', undefined);
      } finally {
        loading.hideLoading();
      }
    },
  );
}

defineExpose({ upload });
</script>
