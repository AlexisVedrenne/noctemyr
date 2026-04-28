<template>
  <div>
    <!-- Preview fichier en attente -->
    <q-card v-if="pendingPreviewUrl" dark flat bordered class="q-mb-sm">
      <div class="row justify-center q-my-md">
        <q-img :src="pendingPreviewUrl" width="10rem" class="bg-grey-9" />
      </div>
      <div class="text-caption text-grey-5 q-px-sm q-pb-xs text-center">
        Aperçu — pas encore sauvegardé
      </div>
    </q-card>

    <!-- Image déjà enregistrée -->
    <q-card v-else-if="currentMediaId" dark flat bordered class="q-mb-sm">
      <div class="row justify-center q-my-md">
        <q-img
          :src="`${api.defaults.baseURL}/media/file/${currentMediaId}?thumbnail=true`"
          width="8rem"
          class="bg-grey-9"
        >
          <q-badge floating>
            <q-btn icon="close" color="negative" dense size="sm" @click="currentMediaId=undefined" />
          </q-badge>
        </q-img>
      </div>
    </q-card>

    <q-file
      v-if="!currentMediaId"
      v-model="pendingFile"
      label="Choisir une image"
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

const props = defineProps<{
  entityType: string;
  mediaId?: string | undefined;
}>();

const mediaStore = MediaStore();
const pendingFile = ref<File | null>(null);
const currentMediaId = ref<string | undefined>(props.mediaId);
const pendingPreviewUrl = computed(() =>
  pendingFile.value ? URL.createObjectURL(pendingFile.value) : null,
);

watch(
  () => props.mediaId,
  (v) => {
    currentMediaId.value = v;
  },
);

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

defineExpose({ upload });
</script>
