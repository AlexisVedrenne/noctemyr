<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--wide system-info-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="system?.label ?? ''" :title-id="titleId" icon="mdi-book-open-page-variant-outline" @close="open = false" />
      <div class="seuil-dialog-body">
        <div class="system-info-head">
          <img v-if="logo" :src="logo" class="system-info-logo" alt="" />
          <div class="system-info-intro">
            <p v-if="summary" class="system-info-summary">{{ summary }}</p>
            <ul v-if="genres.length" class="system-info-genres" :aria-label="$t('campaign.form.systemGenres')">
              <li v-for="g in genres" :key="g">{{ g }}</li>
            </ul>
          </div>
        </div>
        <div v-if="loading" class="system-info-wait" role="status">
          <q-spinner-dots color="primary" size="32px" />
        </div>
        <p v-else-if="loadError" class="seuil-dialog-hint" role="alert">{{ $t('campaign.form.systemRulesError') }}</p>
        <!-- markdownToHtml sanitizes its output -->
        <div v-else-if="rulesHtml" class="system-info-rules" v-html="rulesHtml" />
        <p v-else class="seuil-dialog-hint">{{ $t('campaign.form.systemInfoEmpty') }}</p>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** A game system: logo, summary and full rules, shipped with its code (campaign creation, settings, admin). */
const props = defineProps<{ system: GameSystemDto | null | undefined }>();
const open = defineModel<boolean>({ required: true });
const { t: $t } = useI18n();
const meta = useSystemMeta();
const titleId = `system-${Math.random().toString(36).slice(2, 8)}`;

const key = computed(() => props.system?.key ?? null);
const logo = computed(() => meta.logo(key.value));
const summary = computed(() => meta.summary(key.value));
const genres = computed(() => meta.genres(key.value));

const rulesHtml = ref('');
const loading = ref(false);
const loadError = ref(false);
let request = 0;

// Rules loaded when the window opens (and again if the system or the language changes).
watch([open, key, meta.lang], async ([isOpen, k]) => {
  if (!isOpen) return;
  const mine = ++request;
  loading.value = true;
  loadError.value = false;
  try {
    const md = await meta.loadRules(k);
    if (mine === request) rulesHtml.value = md ? markdownToHtml(md) : '';
  } catch {
    if (mine === request) loadError.value = true;
  } finally {
    if (mine === request) loading.value = false;
  }
}, { immediate: true });
</script>

<style scoped>
.system-info-dialog { max-height: 86vh; }
.system-info-head { display: flex; gap: 16px; align-items: flex-start; margin-bottom: 16px; }
.system-info-logo { width: 72px; height: 72px; flex-shrink: 0; }
.system-info-intro { min-width: 0; }
.system-info-summary { margin: 0; line-height: 1.6; color: var(--sd-ink); }
.system-info-genres { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; padding: 0; }
.system-info-genres li {
  padding: 2px 10px; border: 1px solid var(--sd-gold-line); border-radius: 999px;
  font-size: 0.75rem; color: var(--sd-gold);
}
.system-info-wait { display: grid; place-items: center; padding: 32px; }
.system-info-rules {
  padding: 16px 20px; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.4);
  line-height: 1.7; color: #DCE3F2;
}
.system-info-rules :deep(p) { margin: 0 0 0.7em; }
.system-info-rules :deep(h1) { display: none; }
.system-info-rules :deep(h2) { font-family: var(--sd-display); font-weight: 400; font-size: 1.2rem; color: var(--sd-gold); margin: 1.2em 0 0.4em; }
.system-info-rules :deep(h2:first-child) { margin-top: 0; }
.system-info-rules :deep(h3) { font-family: var(--sd-mono); font-size: 0.9rem; font-weight: 600; letter-spacing: 0.02em; color: var(--sd-ink); margin: 0.9em 0 0.3em; }
.system-info-rules :deep(strong) { color: var(--sd-ink); }
.system-info-rules :deep(em) { color: var(--sd-gold); }
.system-info-rules :deep(ul),
.system-info-rules :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0 0.7em; }
.system-info-rules :deep(blockquote) { border-left: 2px solid var(--sd-gold-line); padding-left: 12px; color: var(--sd-ink-muted); margin: 0.5em 0; }
.system-info-rules :deep(table) { width: 100%; border-collapse: collapse; margin: 0.4em 0 0.9em; font-size: 0.875rem; }
.system-info-rules :deep(th),
.system-info-rules :deep(td) { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--sd-line-soft); vertical-align: top; }
.system-info-rules :deep(th) { color: var(--sd-gold); font-weight: 600; border-bottom-color: var(--sd-gold-line); }
.system-info-rules :deep(hr) { border: none; border-top: 1px solid var(--sd-line); margin: 0.8em 0; }
</style>
