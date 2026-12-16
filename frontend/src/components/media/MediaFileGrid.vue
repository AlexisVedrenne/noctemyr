<template>
  <section class="content-section">
    <div class="section-header">
      <h3 class="section-label">
        <q-icon name="mdi-file-multiple-outline" size="14px" />
        {{ t('media.explorer.files') }}
        <span class="section-count">{{ filteredFiles.length }}</span>
      </h3>
      <label v-if="files.length > 1" class="mini-search">
        <q-icon name="mdi-magnify" size="16px" />
        <input v-model="fileFilter" type="search" :placeholder="t('media.explorer.filter')" :aria-label="t('media.explorer.filter')" />
      </label>
    </div>

    <MediaTiles
      v-if="filteredFiles.length"
      :files="tiles"
      :current-id="currentId"
      @select="emit('select', $event)"
      @toggle-resource="onToggle"
      @delete="onDelete"
    />
    <slot v-else-if="!files.length" name="empty" />
    <p v-else class="no-match">{{ t('media.explorer.noMatch') }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MediaFile } from './mediaTypes';
import MediaTiles, { type MediaTile } from './MediaTiles.vue';

/** Files of the current folder: name filter, tiles (pick, listen, resource star, delete). */
const props = withDefaults(defineProps<{ files: MediaFile[]; currentId?: string | null | undefined }>(), { currentId: null });
const emit = defineEmits<{
  select: [id: string];
  'toggle-resource': [file: MediaFile];
  delete: [file: MediaFile];
}>();

const { t } = useI18n();

const fileFilter = ref('');
const filteredFiles = computed(() => {
  const q = fileFilter.value.toLowerCase().trim();
  return q ? props.files.filter((f) => (f.name || '').toLowerCase().includes(q)) : props.files;
});
const tiles = computed<MediaTile[]>(() =>
  filteredFiles.value.map((f) => ({ id: f.id, name: f.name, size: f.size, mimeType: f.mimeType, isResource: f.isResource })),
);
const byId = (id: string) => props.files.find((f) => f.id === id);
function onToggle(id: string) { const f = byId(id); if (f) emit('toggle-resource', f); }
function onDelete(id: string) { const f = byId(id); if (f) emit('delete', f); }
</script>

<style scoped lang="scss">
@use './media-ui';

.section-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.no-match { margin: 0; padding: 20px; text-align: center; color: var(--sd-ink-muted); font-size: 0.75rem; }
</style>
