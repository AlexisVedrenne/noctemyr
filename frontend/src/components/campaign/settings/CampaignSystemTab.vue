<template>
  <div class="panel-content">
    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.system.sectionTitle') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.system.sectionHint') }}</div>
      </div>
      <div class="section-block-body">
        <div class="system-display">
          <img
            v-if="meta.logo(systemKey)"
            :src="meta.logo(systemKey)!"
            class="system-icon-img"
            alt=""
          />
          <q-icon v-else name="mdi-dice-d20" size="28px" class="system-icon" />
          <div class="system-info">
            <div class="system-label">{{ currentSystemLabel }}</div>
            <div class="field-hint">{{ $t('campaignSettings.system.keyLabel', { key: systemKey || '—' }) }}</div>
          </div>
          <q-btn
            v-if="currentSystem"
            flat round dense
            icon="mdi-information-outline"
            size="sm"
            :aria-label="$t('campaignSettings.system.infoName', { name: currentSystemLabel })"
            @click="systemInfoOpen = true"
          />
        </div>

        <div v-if="currentSystem?.isDeprecated" class="system-deprecated" role="note">
          <q-icon name="mdi-archive-outline" size="16px" />
          {{ $t('campaignSettings.system.deprecated') }}
        </div>

        <!-- Description courte -->
        <div v-if="meta.summary(systemKey)" class="system-description">
          {{ meta.summary(systemKey) }}
        </div>

        <GameSystemInfoDialog v-model="systemInfoOpen" :system="currentSystem" />
      </div>
    </div>

    <!-- Generic system: the GM names the stats, gauges and dice of the campaign -->
    <GenericSystemSettings v-if="systemKey === 'generic'" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { GameSystemStore } from 'src/stores/gameSystem';
import GameSystemInfoDialog from '../GameSystemInfoDialog.vue';
import GenericSystemSettings from './GenericSystemSettings.vue';
import { useSystemMeta } from 'src/game-systems/core/useSystemMeta';

/** Game system of the campaign (read only), its rules, and the generic system's settings. */
const { t: $t } = useI18n();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();
const meta = useSystemMeta();

const systemKey = computed(() => campaignStore.currentCampaign?.gameSystemKey ?? '');
const currentSystemLabel = computed(() => gameSystemStore.getLabel(systemKey.value));
const currentSystem = computed(() => gameSystemStore.getByKey(systemKey.value));
const systemInfoOpen = ref(false);

onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
});
</script>

<style scoped lang="scss">
@use './settings-form';
/* System display */
.system-display {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 4px;
}
.system-icon {
  color: var(--sd-gold);
  flex-shrink: 0;
}
.system-icon-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}
.system-info {
  flex: 1;
}
.system-deprecated {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.35);
  color: #FDE68A;
  font-size: 13px;
}

.system-label {
  font-family: var(--sd-display);
  font-size: 1.15rem;
  color: var(--sd-ink);
}
.system-description {
  padding: 0 4px 10px;
  font-size: 0.75rem;
  color: var(--sd-ink-muted);
  line-height: 1.5;
}
</style>
