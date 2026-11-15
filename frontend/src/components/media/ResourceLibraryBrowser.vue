<template>
  <div class="resource-browser">
    <div class="browser-toolbar">
      <q-input
        v-model="search"
        :placeholder="$t('media.resourceBrowser.search')"
        outlined dense dark color="primary"
        class="browser-search"
      >
        <template #prepend>
          <q-icon name="mdi-magnify" size="15px" color="primary" />
        </template>
      </q-input>
      <button class="action-btn" @click="load">
        <q-icon name="mdi-refresh" size="16px" />
        <q-tooltip>{{ $t('media.resourceBrowser.refresh') }}</q-tooltip>
      </button>
    </div>

    <div class="browser-content">
      <div v-if="loading" class="browser-empty">
        <q-spinner color="primary" size="28px" />
      </div>

      <div v-else-if="!filtered.length" class="browser-empty">
        <q-icon name="mdi-star-off-outline" size="28px" class="empty-icon" />
        <span>{{ $t('media.resourceBrowser.empty') }}</span>
        <span class="empty-hint">{{ $t('media.resourceBrowser.emptyHint') }}</span>
      </div>

      <div v-else class="file-grid">
        <div
          v-for="f in filtered"
          :key="f.id!"
          class="file-card"
          @click="$emit('select:file', f.id!)"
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
            <div class="file-name" :title="f.name ?? ''">{{ f.name }}</div>
            <div class="file-size">{{ humanSize(f.size ?? 0) }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { MediaStore } from 'src/stores/media';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { MediaFileDto } from 'src/interfaces/api/media/MediaFileDto';

const props = defineProps<{
  accept?: string;
}>();

defineEmits<{
  (e: 'select:file', id: string): void;
}>();

const mediaStore = MediaStore();
const search = ref('');
const loading = ref(false);
const resources = ref<MediaFileDto[]>([]);

const mimeTypePrefix = computed(() => {
  if (!props.accept) return undefined;
  const first = props.accept.split(',')[0]!.trim();
  if (first.endsWith('/*')) return first.slice(0, -2) + '/';
  return undefined;
});

const filtered = computed(() => {
  if (!search.value) return resources.value;
  const q = search.value.toLowerCase();
  return resources.value.filter((f) => (f.name ?? '').toLowerCase().includes(q));
});

function isAudio(f: MediaFileDto): boolean {
  return (f.mimeType ?? '').startsWith('audio/') || /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name ?? '');
}

function humanSize(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

async function load() {
  loading.value = true;
  try {
    const data = await mediaStore.fetchResources(mimeTypePrefix.value);
    resources.value = data ?? [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.resource-browser {
  background: rgba(14, 12, 28, 0.98);
  color: #EEF2FF;
  display: flex;
  flex-direction: column;
  min-height: 50vh;
}

.browser-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 14px 10px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.08);
}

.browser-search { flex: 1; }

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(165, 180, 252, 0.45);
  cursor: pointer;
  transition: background 120ms, color 120ms;
  flex-shrink: 0;
}
.action-btn:hover { background: rgba(99, 102, 241, 0.12); color: #A5B4FC; }

.browser-content {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
}

.browser-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 24px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.40);
  text-align: center;
}
.empty-icon { color: rgba(165, 180, 252, 0.18); margin-bottom: 4px; }
.empty-hint { font-size: 11px; color: rgba(165, 180, 252, 0.25); max-width: 260px; }

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}

.file-card {
  display: flex;
  flex-direction: column;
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

.browser-content::-webkit-scrollbar { width: 4px; }
.browser-content::-webkit-scrollbar-track { background: transparent; }
.browser-content::-webkit-scrollbar-thumb {
  background: rgba(167, 139, 250, 0.18);
  border-radius: 4px;
}
</style>
