<template>
  <div class="storage">
    <div v-if="loading && !usage" class="storage-wait" role="status"><q-spinner-dots color="primary" size="32px" /></div>

    <template v-if="usage">
      <StorageMeter :used-bytes="usage.usedBytes" :limit-bytes="usage.limitBytes" />
      <p v-if="full" class="storage-full" role="status">
        <q-icon name="mdi-alert-outline" size="18px" />
        <span>{{ t('storage.full') }}</span>
      </p>
      <p class="storage-hint">{{ t('storage.hint') }}</p>

      <h3 v-if="files.length" class="storage-title">{{ t('storage.largest') }}</h3>
      <ul v-if="files.length" class="storage-files">
        <li v-for="f in files" :key="f.id" class="storage-file">
          <span class="file-thumb" aria-hidden="true">
            <img v-if="f.mimeType.startsWith('image/')" :src="mediaUrl(f.id, true)" alt="" loading="lazy" />
            <q-icon v-else :name="iconOf(f.mimeType)" size="20px" />
          </span>
          <span class="file-text">
            <span class="file-name" :title="f.name">{{ f.name }}</span>
            <span class="file-sub">{{ t('storage.sentOn', { date: new Date(f.createdAt).toLocaleDateString(locale) }) }}</span>
          </span>
          <span class="file-size">{{ humanSize(f.size) }}</span>
          <q-btn
            flat round dense
            icon="mdi-delete-outline"
            class="file-delete"
            :aria-label="t('media.explorer.deleteFileName', { name: f.name })"
            @click="confirmDelete(f)"
          />
        </li>
      </ul>
      <p v-else class="storage-hint">{{ t('storage.empty') }}</p>
    </template>

    <div v-if="error" class="form-error" role="alert">
      <q-icon name="mdi-alert-circle-outline" size="18px" />
      <span>{{ error }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { deleteStoredFile, fetchLargestFiles, fetchStorageUsage } from 'src/api/storageApi';
import { apiErrorMessage } from 'src/plugin/apiError';
import { humanSize } from 'src/utils/mediaFile';
import { mediaUrl } from 'src/utils/mediaUrl';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import StorageMeter from './StorageMeter.vue';
import type { StorageUsageDto, StoredFileDto } from 'src/interfaces/api/storage/storageDto';

/** Space of the account and its largest files, to make room (profile window, "Storage" tab). */
const { t, locale } = useI18n();
const $q = useQuasar();
const usage = ref<StorageUsageDto | null>(null);
const files = ref<StoredFileDto[]>([]);
const loading = ref(false);
const error = ref('');

const full = computed(() => {
  const u = usage.value;
  return !!u && u.limitBytes !== null && u.usedBytes >= u.limitBytes * 0.9;
});

function iconOf(mimeType: string): string {
  if (mimeType.startsWith('audio/')) return 'mdi-music-note';
  return mimeType.startsWith('video/') ? 'mdi-movie-outline' : 'mdi-file-outline';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    [usage.value, files.value] = await Promise.all([fetchStorageUsage(), fetchLargestFiles()]);
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}

function confirmDelete(file: StoredFileDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('media.explorer.deleteFileTitle'),
      message: t('media.explorer.deleteFileMsg', { name: file.name }),
      confirmLabel: t('media.explorer.delete'),
    },
  }).onOk(() => { void remove(file); });
}

async function remove(file: StoredFileDto) {
  try {
    await deleteStoredFile(file.id);
    await load();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  }
}

onMounted(load);
</script>

<style scoped>
.storage { display: flex; flex-direction: column; gap: 12px; }
.storage-wait { display: grid; place-items: center; min-height: 120px; }
.storage-hint { margin: 0; font-size: 0.75rem; line-height: 1.5; color: var(--sd-ink-muted); }
.storage-full { margin: 0; display: flex; gap: 8px; font-size: 0.8125rem; line-height: 1.5; color: #FBBF24; }
.storage-full .q-icon { margin-top: 1px; flex-shrink: 0; }
.storage-title { margin: 8px 0 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; line-height: 1.5; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.storage-files { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.storage-file { display: flex; align-items: center; gap: 12px; min-height: 56px; border-top: 1px solid var(--sd-line-soft); }
.file-thumb { flex: none; width: 40px; height: 40px; display: grid; place-items: center; overflow: hidden; border-radius: 4px; background: rgba(4, 8, 15, 0.6); color: var(--sd-gold); }
.file-thumb img { width: 100%; height: 100%; object-fit: cover; }
.file-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; }
.file-sub { font-size: 0.75rem; color: var(--sd-ink-muted); }
.file-size { flex: none; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.storage .file-delete { color: #FCA5A5 !important; }
</style>
