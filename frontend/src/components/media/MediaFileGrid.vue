<template>
  <div class="content-section">
    <div class="section-header">
      <div class="section-label">
        <q-icon name="mdi-image-multiple-outline" size="13px" />
        {{ $t('media.explorer.files') }}
        <span class="section-count">{{ filteredFiles.length }}</span>
      </div>
      <q-input
        v-model="fileFilter"
        :placeholder="$t('media.explorer.filter')"
        outlined dense dark color="primary"
        class="dialog-input file-search"
      >
        <template #prepend>
          <q-icon name="mdi-magnify" size="14px" color="primary" />
        </template>
      </q-input>
    </div>

    <div v-if="filteredFiles.length" class="file-grid">
      <div
        v-for="f in filteredFiles"
        :key="f.id"
        class="file-card"
        role="button"
        tabindex="0"
        :aria-label="$t('media.explorer.pickFile', { name: f.name })"
        @click="emit('select', f.id)"
        @keydown.enter.self.prevent="emit('select', f.id)"
        @keydown.space.self.prevent="emit('select', f.id)"
      >
        <div class="file-thumb">
          <div v-if="isAudio(f)" class="file-thumb-audio">
            <q-icon name="mdi-music-note" size="30px" />
          </div>
          <q-img
            v-else
            :src="mediaUrl(f.id, true)"
            class="file-thumb-img"
          />
        </div>
        <div class="file-info">
          <div class="file-name" :title="f.name">{{ f.name }}</div>
          <div class="file-size">{{ humanSize(f.size) }}</div>
        </div>

        <button
          type="button"
          class="file-resource-btn"
          :class="{ 'file-resource-btn--active': f.isResource }"
          :aria-label="f.isResource ? $t('media.explorer.unpinName', { name: f.name }) : $t('media.explorer.pinName', { name: f.name })"
          :aria-pressed="!!f.isResource"
          @click.stop="emit('toggle-resource', f)"
        >
          <q-icon :name="f.isResource ? 'mdi-star' : 'mdi-star-outline'" size="14px" />
          <q-tooltip :delay="400">{{ f.isResource ? $t('media.explorer.unpin') : $t('media.explorer.pin') }}</q-tooltip>
        </button>

        <button
          type="button"
          class="file-delete-btn"
          :aria-label="$t('media.explorer.deleteFileName', { name: f.name })"
          @click.stop="emit('delete', f)"
        >
          <q-icon name="mdi-delete-outline" size="14px" />
          <q-tooltip :delay="400">{{ $t('media.explorer.deleteFileName', { name: f.name }) }}</q-tooltip>
        </button>
        <q-menu context-menu>
          <div class="ctx-menu">
            <button v-close-popup class="ctx-item ctx-item--danger" @click="emit('delete', f)">
              <q-icon name="mdi-delete-outline" size="14px" />
              {{ $t('media.explorer.delete') }}
            </button>
          </div>
        </q-menu>
      </div>
    </div>

    <div v-else class="empty-files">
      <q-icon name="mdi-image-off-outline" size="28px" class="empty-files-icon" />
      <span>{{ $t('media.explorer.noFiles') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import { humanSize, isAudio } from 'src/utils/mediaFile';
import type { MediaFile } from './mediaTypes';

/** Files of the current folder: name filter, resource star, delete from the context menu. */
const props = defineProps<{ files: MediaFile[] }>();
const emit = defineEmits<{
  select: [id: string];
  'toggle-resource': [file: MediaFile];
  delete: [file: MediaFile];
}>();

const { t: $t } = useI18n();

const fileFilter = ref('');
const filteredFiles = computed(() => {
  if (!fileFilter.value) return props.files;
  const q = fileFilter.value.toLowerCase();
  return props.files.filter((f) => (f.name || '').toLowerCase().includes(q));
});
</script>

<style scoped lang="scss">
@use './media-ui';

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.section-count {
  font-size: 10px;
  font-weight: 600;
  background: rgba(99, 102, 241, 0.15);
  border-radius: 10px;
  padding: 1px 6px;
  color: #818CF8;
}
.file-search { max-width: 160px; }

/* ─── File grid ──────────────────────────────────────── */
.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}
.file-card {
  display: flex;
  flex-direction: column;
  position: relative;
  background: rgba(30, 27, 75, 0.50);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: background 150ms, border-color 150ms, transform 150ms;
}
.file-card:hover {
  background: rgba(99, 102, 241, 0.12);
  border-color: rgba(99, 102, 241, 0.35);
  transform: translateY(-2px);
}
.file-resource-btn {
  position: absolute;
  top: 5px;
  right: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 5px;
  background: rgba(14, 12, 28, 0.65);
  color: #A5B4FC;
  cursor: pointer;
  transition: opacity 120ms, color 120ms, background 120ms;
}
.file-delete-btn {
  position: absolute;
  top: 5px;
  left: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 5px;
  background: rgba(14, 12, 28, 0.65);
  color: #FCA5A5;
  cursor: pointer;
  transition: color 120ms, background 120ms;
}
.file-delete-btn:hover { background: rgba(127, 29, 29, 0.85); color: #FECACA; }
.file-card:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 2px; }
.file-resource-btn:hover { background: rgba(30, 27, 75, 0.90); color: #FBBF24; }
.file-resource-btn--active {
  opacity: 1;
  color: #FBBF24;
  background: rgba(14, 12, 28, 0.65);
}
.file-thumb {
  height: 90px;
  background: rgba(99, 102, 241, 0.06);
  overflow: hidden;
}
.file-thumb-img { width: 100%; height: 100%; }
.file-thumb-audio {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(167, 139, 250, 0.50);
  background: rgba(99, 102, 241, 0.08);
}
.file-info {
  padding: 7px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.file-name {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  color: rgba(238, 242, 255, 0.80);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.file-size {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  color: rgba(165, 180, 252, 0.40);
}
.empty-files {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.35);
}
.empty-files-icon { color: rgba(165, 180, 252, 0.15); }
</style>
