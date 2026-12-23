<template>
  <div class="rules-panel">
    <div v-if="systemKey" class="rules-system">
      <img v-if="logo" :src="logo" class="rules-system-logo" alt="" />
      <div class="rules-system-text">
        <div class="rules-system-kicker">{{ t('game.rules.kicker') }}</div>
        <div class="rules-system-name">{{ label }}</div>
      </div>
    </div>
    <DocReader
      v-if="systemKey"
      class="rules-reader"
      :markdown="markdown"
      :loading="loading"
      :error="error"
      :memory-key="memoryKey"
    />
    <p v-else class="rules-none">{{ t('game.rules.noSystem') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';
import { useSystemRules } from 'src/game-systems/core/useSystemRules';
import DocReader from 'src/components/docs/DocReader.vue';

/**
 * "Rules" tab of the game (rail and companion, GM and players): the rules of the campaign's
 * game system, read in the shared reader. The reading place is found again on reopening.
 */
const { t } = useI18n();
const campaignStore = CampaignStore();
const meta = useSystemMeta();

const systemKey = computed(() => campaignStore.currentCampaign?.gameSystemKey ?? null);
const label = computed(() => (systemKey.value ? gameSystemRegistry.get(systemKey.value)?.label ?? systemKey.value : ''));
const logo = computed(() => meta.logo(systemKey.value));
const memoryKey = computed(() => `${campaignStore.currentCampaign?.id ?? ''}:${systemKey.value ?? ''}:${meta.lang.value}`);
const { markdown, loading, error } = useSystemRules(systemKey, ref(true));
</script>

<style scoped>
/* The panel body makes its child scroll: here the reader scrolls, under the system's name. */
.rules-panel { display: flex; flex-direction: column; min-height: 0; overflow: hidden !important; }
.rules-system {
  display: flex; align-items: center; gap: 10px; flex-shrink: 0;
  padding: 10px 14px; border-bottom: 1px solid var(--sd-line-soft, rgba(255, 255, 255, 0.08));
}
.rules-system-logo { width: 36px; height: 36px; flex-shrink: 0; }
.rules-system-text { min-width: 0; }
.rules-system-kicker {
  font-family: var(--sd-mono, 'IBM Plex Mono', monospace); font-size: 0.625rem;
  letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted, #AEB9D3);
}
.rules-system-name { font-family: var(--sd-display, 'New Rocker', Georgia, serif); font-size: 1.1rem; line-height: 1.2; color: #FDC800; }
.rules-reader { flex: 1; }
.rules-none { margin: 16px; color: var(--sd-ink-muted, #AEB9D3); }
</style>
