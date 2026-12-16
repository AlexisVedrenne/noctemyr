<template>
  <div class="resource-browser">
    <div class="browser-toolbar">
      <h3 class="section-label">
        <q-icon name="mdi-star-outline" size="14px" />
        {{ t('media.resourceBrowser.title') }}
        <span class="section-count">{{ resources.length }}</span>
      </h3>
      <label class="mini-search browser-search">
        <q-icon name="mdi-magnify" size="16px" />
        <input v-model="search" type="search" :placeholder="t('media.resourceBrowser.search')" :aria-label="t('media.resourceBrowser.search')" />
      </label>
      <button type="button" class="action-btn" :aria-label="t('media.resourceBrowser.refresh')" @click="load">
        <q-icon name="mdi-refresh" size="16px" />
        <q-tooltip class="mt-pop">{{ t('media.resourceBrowser.refresh') }}</q-tooltip>
      </button>
    </div>
    <p class="browser-hint">{{ t('media.resourceBrowser.hint') }}</p>

    <div class="browser-content">
      <div v-if="loading" class="browser-empty">
        <q-spinner color="primary" size="28px" />
      </div>
      <div v-else-if="!resources.length" class="browser-empty">
        <q-icon name="mdi-star-off-outline" size="34px" class="empty-icon" />
        <span class="empty-title">{{ t('media.resourceBrowser.empty') }}</span>
        <span class="empty-hint">{{ t('media.resourceBrowser.emptyHint') }}</span>
      </div>
      <div v-else-if="!tiles.length" class="browser-empty">
        <span class="empty-hint">{{ t('media.explorer.noMatch') }}</span>
      </div>
      <MediaTiles
        v-else
        :files="tiles"
        :current-id="currentId"
        :deletable="false"
        @select="emit('select:file', $event)"
        @toggle-resource="onUnpin"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { MediaStore } from 'src/stores/media';
import type { MediaFileDto } from 'src/interfaces/api/media/MediaFileDto';
import MediaTiles, { type MediaTile } from './MediaTiles.vue';

/** The user's resource library (starred files of all their media): pick, listen, unstar. */
const props = withDefaults(defineProps<{ accept?: string; currentId?: string | null | undefined }>(), { currentId: null });
const emit = defineEmits<{ 'select:file': [id: string] }>();

const { t } = useI18n();
const mediaStore = MediaStore();
const search = ref('');
const loading = ref(false);
const resources = ref<MediaFileDto[]>([]);

const mimeTypePrefix = computed(() => {
  if (!props.accept) return undefined;
  const first = props.accept.split(',')[0]!.trim();
  return first.endsWith('/*') ? first.slice(0, -2) + '/' : undefined;
});

const tiles = computed<MediaTile[]>(() => {
  const q = search.value.toLowerCase().trim();
  return resources.value
    .filter((f): f is MediaFileDto & { id: string } => !!f.id)
    .filter((f) => !q || (f.name ?? '').toLowerCase().includes(q))
    .map((f) => ({ id: f.id, name: f.name ?? '', size: f.size, mimeType: f.mimeType, isResource: true }));
});

async function load() {
  loading.value = true;
  try {
    resources.value = (await mediaStore.fetchResources(mimeTypePrefix.value)) ?? [];
  } finally {
    loading.value = false;
  }
}
onMounted(load);

/** Unstar: the file leaves the library (it stays in its folder); put back on refusal. */
async function onUnpin(id: string) {
  const idx = resources.value.findIndex((f) => f.id === id);
  if (idx === -1) return;
  const [removed] = resources.value.splice(idx, 1);
  if (!(await mediaStore.toggleResource(id, false)) && removed) resources.value.splice(idx, 0, removed);
}
</script>

<style scoped lang="scss">
@use './media-ui';

.resource-browser { height: 100%; min-height: 0; display: flex; flex-direction: column; color: var(--sd-ink); }
.browser-toolbar { display: flex; align-items: center; gap: 10px; padding: 12px 16px 6px; }
.browser-search { flex: 1; max-width: 360px; margin-left: auto; }
.browser-hint { margin: 0; padding: 0 16px 10px; border-bottom: 1px solid var(--sd-line-soft); color: var(--sd-ink-muted); font-size: 0.75rem; }
.browser-content { flex: 1; min-height: 0; overflow-y: auto; padding: 16px; }
.browser-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 48px 24px; text-align: center; }
.empty-icon { color: var(--sd-gold-line); }
.empty-title { font-family: var(--sd-display); font-size: 1.15rem; color: var(--sd-ink); }
.empty-hint { max-width: 320px; font-size: 0.75rem; color: var(--sd-ink-muted); }
</style>
