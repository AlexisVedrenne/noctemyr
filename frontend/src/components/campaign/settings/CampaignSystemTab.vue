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
            v-if="currentSystem?.iconUrl"
            :src="currentSystem.iconUrl"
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
            color="purple-3"
            size="sm"
            @click="systemInfoOpen = true"
          />
        </div>

        <!-- Description courte -->
        <div v-if="currentSystem?.description" class="system-description">
          {{ currentSystem.description }}
        </div>

        <GameSystemInfoDialog v-model="systemInfoOpen" :system="currentSystem" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { GameSystemStore } from 'src/stores/gameSystem';
import GameSystemInfoDialog from '../GameSystemInfoDialog.vue';

/** Game system of the campaign (read only) and its rules. */
const { t: $t } = useI18n();
const campaignStore = CampaignStore();
const gameSystemStore = GameSystemStore();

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
  color: #A78BFA;
  opacity: 0.80;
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
.system-label {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #EEF2FF;
}
.system-description {
  padding: 0 4px 10px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(238, 242, 255, 0.55);
  line-height: 1.5;
}
</style>
