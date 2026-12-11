<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog system-info-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="system?.label ?? ''" :title-id="titleId" icon="mdi-dice-d20" @close="open = false" />
      <div class="seuil-dialog-body">
        <img v-if="system?.iconUrl" :src="system.iconUrl" class="system-info-icon" alt="" />
        <p v-if="system?.description" class="system-info-description">{{ system.description }}</p>
        <section v-if="system?.rulesContent" class="system-info-rules">
          <h3 class="system-info-rules-title">{{ $t('campaign.form.systemInfoRules') }}</h3>
          <!-- markdownToHtml sanitizes its output -->
          <div class="system-info-rules-content" v-html="markdownToHtml(system.rulesContent)" />
        </section>
        <p v-if="!system?.description && !system?.rulesContent" class="seuil-dialog-hint">{{ $t('campaign.form.systemInfoEmpty') }}</p>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Description and full rules of a game system (campaign creation and campaign settings). */
defineProps<{ system: GameSystemDto | null | undefined }>();
const open = defineModel<boolean>({ required: true });
const { t: $t } = useI18n();
const titleId = `system-${Math.random().toString(36).slice(2, 8)}`;
</script>

<style scoped>
.system-info-dialog { max-height: 80vh; }
.system-info-icon { width: 48px; height: 48px; object-fit: contain; border-radius: 4px; }
.system-info-description { margin: 0; line-height: 1.6; }
.system-info-rules-title { margin: 0 0 8px; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); font-weight: 400; }
.system-info-rules-content {
  padding: 16px; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.4);
  line-height: 1.7; color: #DCE3F2;
}
.system-info-rules-content :deep(p) { margin: 0 0 0.7em; }
.system-info-rules-content :deep(p:last-child) { margin-bottom: 0; }
.system-info-rules-content :deep(h1),
.system-info-rules-content :deep(h2) { font-family: var(--sd-display); font-weight: 400; color: var(--sd-gold); margin: 0.8em 0 0.4em; }
.system-info-rules-content :deep(h1) { font-size: 1.3rem; }
.system-info-rules-content :deep(h2) { font-size: 1.1rem; }
.system-info-rules-content :deep(h3) { font-size: 0.875rem; font-weight: 600; color: var(--sd-ink); margin: 0.6em 0 0.25em; }
.system-info-rules-content :deep(strong) { color: var(--sd-ink); }
.system-info-rules-content :deep(em) { color: var(--sd-gold); }
.system-info-rules-content :deep(ul),
.system-info-rules-content :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0; }
.system-info-rules-content :deep(blockquote) { border-left: 2px solid var(--sd-gold-line); padding-left: 12px; color: var(--sd-ink-muted); margin: 0.5em 0; }
.system-info-rules-content :deep(hr) { border: none; border-top: 1px solid var(--sd-line); margin: 0.8em 0; }
</style>
