<template>
  <q-dialog v-model="open" transition-show="fade" transition-hide="fade">
    <q-card class="pin-viewer-card" dark>
      <!-- Header -->
      <div class="viewer-header">
        <div class="viewer-header-left">
          <div class="viewer-type-badge" :class="typeBadgeClass">
            <q-icon :name="typeIcon" size="11px" />
            {{ typeLabel }}
          </div>
          <h2 class="viewer-title">{{ pin?.title || 'Sans titre' }}</h2>
        </div>
        <q-btn flat round dense icon="close" class="viewer-close-btn" v-close-popup />
      </div>
      <q-separator dark />

      <!-- Image -->
      <template v-if="pin?.type === 'Image' && pin.mediaFileId">
        <div class="viewer-image-wrap">
          <img
            :src="`${apiBase}/media/file/${pin.mediaFileId}`"
            class="viewer-image"
            alt=""
          />
        </div>
      </template>

      <!-- PDF -->
      <template v-else-if="pin?.type === 'PDF' && pin.mediaFileId">
        <div class="viewer-pdf-wrap">
          <iframe
            :src="`${apiBase}/media/file/${pin.mediaFileId}`"
            class="viewer-pdf"
            title="PDF"
          />
        </div>
      </template>

      <!-- Texte riche HTML -->
      <template v-else-if="pin?.content">
        <div class="viewer-content">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="tiptap-render" v-html="pin.content" />
        </div>
      </template>

      <template v-else>
        <div class="viewer-empty">
          <q-icon name="article" size="28px" style="color: #3d2a1e" />
          <span>Aucun contenu</span>
        </div>
      </template>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { api } from 'src/boot/axios';

const open = defineModel<boolean>({ default: false });

const props = defineProps<{
  pin: MapPinDto | null;
}>();

const apiBase = api.defaults.baseURL;

const typeIcon = computed(() => {
  if (props.pin?.type === 'PDF') return 'picture_as_pdf';
  if (props.pin?.type === 'Image') return 'image';
  return 'article';
});
const typeLabel = computed(() => {
  if (props.pin?.type === 'PDF') return 'PDF';
  if (props.pin?.type === 'Image') return 'Image';
  return 'Document';
});
const typeBadgeClass = computed(() => {
  if (props.pin?.type === 'PDF') return 'badge--pdf';
  if (props.pin?.type === 'Image') return 'badge--image';
  return 'badge--text';
});
</script>

<style scoped>
.pin-viewer-card {
  min-width: 480px;
  max-width: 760px;
  width: 100%;
  max-height: 82vh;
  overflow-y: auto;
  /* q-card dark donne rgba(25,15,8,0.6) + border orange via theme-dark.css */
}

/* Header */
.viewer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 14px;
}

.viewer-header-left {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.viewer-type-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 2px 8px;
  border-radius: 4px;
  width: fit-content;
}

.badge--image {
  background: rgba(209, 138, 71, 0.12);
  color: #d18a47;
  border: 1px solid rgba(209, 138, 71, 0.25);
}

.badge--text {
  background: rgba(201, 162, 39, 0.1);
  color: #c9a227;
  border: 1px solid rgba(201, 162, 39, 0.22);
}

.badge--pdf {
  background: rgba(229, 91, 19, 0.1);
  color: #e55b13;
  border: 1px solid rgba(229, 91, 19, 0.22);
}

.viewer-title {
  font-size: 18px;
  font-weight: 600;
  color: #f0e4d2;
  margin: 0;
  line-height: 1.3;
}

.viewer-close-btn {
  flex-shrink: 0;
  margin-top: 2px;
  color: #5a4030 !important;
}

/* Image */
.viewer-image-wrap {
  padding: 20px;
  display: flex;
  justify-content: center;
  background: rgba(0, 0, 0, 0.15);
}

.viewer-image {
  max-width: 100%;
  max-height: 56vh;
  object-fit: contain;
  border-radius: 6px;
  border: 1px solid rgba(229, 91, 19, 0.15);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
}

/* Text content */
.viewer-content {
  padding: 18px 22px 22px;
}

.viewer-content :deep(.tiptap-render) {
  color: #e8d8c8;
  font-size: 14px;
  line-height: 1.7;
}

.viewer-content :deep(.tiptap-render p) { margin: 0 0 10px 0; }
.viewer-content :deep(.tiptap-render h1) {
  font-size: 1.4em;
  font-weight: 700;
  color: #f0e4d2;
  margin: 16px 0 8px;
}
.viewer-content :deep(.tiptap-render h2) {
  font-size: 1.2em;
  font-weight: 600;
  color: #e8d8c0;
  margin: 14px 0 6px;
}
.viewer-content :deep(.tiptap-render ul),
.viewer-content :deep(.tiptap-render ol) {
  padding-left: 20px;
  margin: 0 0 10px;
}
.viewer-content :deep(.tiptap-render li) { margin-bottom: 4px; }
.viewer-content :deep(.tiptap-render blockquote) {
  border-left: 3px solid rgba(201, 162, 39, 0.4);
  padding-left: 14px;
  color: #8a7060;
  margin: 10px 0;
  font-style: italic;
}
.viewer-content :deep(.tiptap-render hr) {
  border: none;
  border-top: 1px solid rgba(229, 91, 19, 0.15);
  margin: 16px 0;
}
.viewer-content :deep(.tiptap-render strong) { color: #f0e4d2; font-weight: 600; }
.viewer-content :deep(.tiptap-render em) { color: #a89080; }

/* PDF */
.viewer-pdf-wrap {
  padding: 0;
  background: rgba(0, 0, 0, 0.15);
  display: flex;
  justify-content: center;
}

.viewer-pdf {
  width: 100%;
  height: 62vh;
  border: none;
  border-radius: 0;
}

/* Empty */
.viewer-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 20px;
  color: #8a7868;
  font-size: 13px;
}
</style>
