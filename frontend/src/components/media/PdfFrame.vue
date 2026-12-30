<!-- A PDF shown in the page. Its bytes are fetched first: by its address, the service worker of the installed app would
     answer the frame with the app itself. -->
<template>
  <div class="pdf">
    <iframe v-if="file" :src="file" class="pdf-frame" :title="title" />
    <div v-else class="pdf-state" role="status">
      <q-icon v-if="failed" name="mdi-file-alert-outline" size="28px" aria-hidden="true" />
      <q-spinner v-else size="28px" />
      <span>{{ failed ? t('media.pdf.failed', { reason: failed }) : t('media.pdf.loading') }}</span>
    </div>
    <!-- Phones do not show a PDF inside a page. -->
    <a v-if="file" class="pdf-open" :href="file" target="_blank" rel="noopener">
      <q-icon name="mdi-open-in-new" size="16px" aria-hidden="true" />{{ t('media.pdf.open') }}
    </a>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { fetchMedia, mediaUrl } from 'src/utils/mediaUrl';
import { apiErrorMessage } from 'src/plugin/apiError';

const props = defineProps<{ mediaId: string; title: string }>();
const { t } = useI18n();
const file = ref<string | null>(null);
const failed = ref('');

function release() {
  if (file.value) URL.revokeObjectURL(file.value);
  file.value = null;
}
let closed = false;
watch(() => props.mediaId, async (id) => {
  release();
  failed.value = '';
  try {
    const bytes = await fetchMedia(mediaUrl(id));
    if (closed || id !== props.mediaId) return;
    file.value = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  } catch (e) {
    if (id === props.mediaId) failed.value = apiErrorMessage(e);
  }
}, { immediate: true });
onBeforeUnmount(() => { closed = true; release(); });
</script>

<style scoped>
.pdf { width: 100%; display: flex; flex-direction: column; }
.pdf-frame { width: 100%; height: 64vh; border: 0; }
.pdf-state { min-height: 180px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: var(--sd-ink-muted); }
.pdf-open { align-self: center; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 12px; color: var(--sd-gold); }
</style>
