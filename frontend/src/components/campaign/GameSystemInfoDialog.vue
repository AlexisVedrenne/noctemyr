<template>
  <q-dialog v-model="open">
    <div class="system-info-dialog">
      <div class="system-info-header">
        <img
          v-if="system?.iconUrl"
          :src="system.iconUrl"
          class="system-info-icon"
          alt=""
        />
        <q-icon v-else name="mdi-dice-d20" size="28px" color="primary" />
        <span class="system-info-title">{{ system?.label }}</span>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" :aria-label="$t('common.close')" @click="open = false" />
      </div>
      <div v-if="system?.description" class="system-info-description">
        {{ system.description }}
      </div>
      <div v-if="system?.rulesContent" class="system-info-rules">
        <div class="system-info-rules-title">{{ $t('campaign.form.systemInfoRules') }}</div>
        <!-- markdownToHtml sanitizes its output -->
        <div class="system-info-rules-content" v-html="markdownToHtml(system.rulesContent)" />
      </div>
      <div v-if="!system?.description && !system?.rulesContent" class="system-info-empty">
        {{ $t('campaign.form.systemInfoEmpty') }}
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';
import { markdownToHtml } from 'src/utils/markdownToHtml';

/** Description and full rules of a game system (campaign creation and campaign settings). */
defineProps<{ system: GameSystemDto | null | undefined }>();
const open = defineModel<boolean>({ required: true });
const { t: $t } = useI18n();
</script>

<style scoped lang="scss">
/* System info dialog */
.system-info-dialog {
  width: 480px;
  max-width: 96vw;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.95);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  overflow: hidden;
}
.system-info-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}
.system-info-icon {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}
.system-info-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}
.system-info-description {
  padding: 16px 20px 8px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  line-height: 1.6;
  flex-shrink: 0;
}
.system-info-rules {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  padding: 0 20px 20px;
}
.system-info-rules-title {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.45);
  margin-bottom: 8px;
}
.system-info-rules-content {
  flex: 1;
  overflow-y: auto;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(238, 242, 255, 0.80);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.10);
  border-radius: 8px;
  padding: 14px 16px;
  margin: 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.25); border-radius: 2px; }

  :deep(p) { margin: 0 0 0.7em; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(h1) { font-family: 'Gloock', serif; font-size: 1.15rem; color: #EEF2FF; margin: 0.8em 0 0.4em; }
  :deep(h2) { font-family: 'Gloock', serif; font-size: 1rem; color: #C4B5FD; margin: 0.7em 0 0.3em; }
  :deep(h3) { font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 600; color: #A78BFA; margin: 0.6em 0 0.25em; }
  :deep(strong) { color: #EEF2FF; font-weight: 700; }
  :deep(em) { color: #FBBF24; font-style: italic; }
  :deep(ul), :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0; }
  :deep(li) { margin: 0.2em 0; }
  :deep(blockquote) { border-left: 3px solid rgba(99, 102, 241, 0.50); padding-left: 10px; color: rgba(165, 180, 252, 0.70); margin: 0.5em 0; }
  :deep(hr) { border: none; border-top: 1px solid rgba(167, 139, 250, 0.20); margin: 0.8em 0; }
}
.system-info-empty {
  padding: 20px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.45);
  text-align: center;
}
</style>
