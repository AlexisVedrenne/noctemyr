<template>
  <div class="panel-content">
    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.combat.sectionTitle') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.combat.sectionHint') }}</div>
      </div>
      <div class="section-block-body">
        <div class="form-section">
          <q-select
            v-model="settings.combat.initiativeMode"
            :options="initiativeOptions"
            outlined dense dark color="primary"
            emit-value map-options
            :label="$t('campaignSettings.combat.initiativeLabel')"
            class="dialog-input"
          />
          <div class="field-hint q-mt-xs">{{ $t('campaignSettings.combat.initiativeHint') }}</div>
        </div>

        <div class="toggle-items q-mt-sm">
          <div class="toggle-item">
            <q-toggle v-model="settings.combat.statusEffectsEnabled" color="primary" :label="$t('campaignSettings.combat.statusEffects')" />
            <div class="field-hint">{{ $t('campaignSettings.combat.statusEffectsHint') }}</div>
          </div>
          <div class="toggle-item">
            <q-toggle v-model="settings.combat.showHpToPlayers" color="primary" :label="$t('campaignSettings.combat.showHp')" />
            <div class="field-hint">{{ $t('campaignSettings.combat.showHpHint') }}</div>
          </div>
        </div>
        <div class="row justify-end q-mt-sm">
          <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="savingSettings" @click="emit('save-settings')" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CampaignSettings } from 'src/interfaces/api/world/campaignSettings';

/** Combat options of the campaign. */
defineProps<{ savingSettings: boolean }>();
const settings = defineModel<CampaignSettings>('settings', { required: true });
const emit = defineEmits<{ 'save-settings': [] }>();

const { t } = useI18n();
const $t = t;

const initiativeOptions = computed(() => [
  { label: t('campaignSettings.combat.initiativeAuto'), value: 'auto' },
  { label: t('campaignSettings.combat.initiativeManual'), value: 'manual' },
]);
</script>

<style scoped lang="scss">
@use './settings-form';
</style>
