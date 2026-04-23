<template>
  <q-dialog v-model="open" transition-show="fade" transition-hide="fade">
    <q-card class="pin-viewer-card" dark>
      <q-card-section class="row items-center q-pb-none">
        <div class="text-subtitle1 text-grey-3">{{ pin?.title || 'Document' }}</div>
        <q-space />
        <q-btn flat round dense icon="close" color="grey-4" @click="open = false" />
      </q-card-section>

      <q-separator dark />

      <!-- Image -->
      <template v-if="pin?.type === 'Image' && pin.mediaFileId">
        <q-card-section class="flex flex-center pin-viewer-image-section">
          <img
            :src="`${apiBase}/media/file/${pin.mediaFileId}`"
            class="pin-viewer-image"
            alt=""
          />
        </q-card-section>
      </template>

      <!-- Texte riche HTML -->
      <template v-else-if="pin?.content">
        <q-card-section class="pin-viewer-content">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="tiptap-render" v-html="pin.content" />
        </q-card-section>
      </template>

      <template v-else>
        <q-card-section class="text-center text-grey-6 q-py-xl">
          Aucun contenu.
        </q-card-section>
      </template>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { api } from 'src/boot/axios';

const open = defineModel<boolean>({ default: false });

defineProps<{
  pin: MapPinDto | null;
}>();

const apiBase = api.defaults.baseURL;
</script>

<style scoped>
.pin-viewer-card {
  background: #1a1a2e;
  border: 1px solid rgba(255, 255, 255, 0.1);
  min-width: 480px;
  max-width: 760px;
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
}
.pin-viewer-image-section {
  padding: 16px;
}
.pin-viewer-image {
  max-width: 100%;
  max-height: 60vh;
  object-fit: contain;
  border-radius: 4px;
}
.pin-viewer-content {
  padding: 24px;
}
</style>
