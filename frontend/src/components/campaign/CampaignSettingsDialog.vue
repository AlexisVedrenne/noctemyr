<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile>
    <div ref="rootRef" class="campaign-settings-dialog">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-cog-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('campaignSettings.title') }}</div>
          <div class="header-subtitle">{{ name || $t('campaignSettings.defaultName') }}</div>
        </div>
        <q-btn
          flat round dense icon="mdi-close" color="purple-3" size="sm"
          :aria-label="$t('common.close')"
          @click="requestClose"
        />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="general" icon="mdi-tune-variant" :label="$t('campaignSettings.tabs.general')" />
          <q-tab name="players" icon="mdi-account-group-outline" :label="$t('campaignSettings.tabs.players')" />
          <q-tab name="system" icon="mdi-cog-outline" :label="$t('campaignSettings.tabs.system')" />
          <q-tab name="combat" icon="mdi-shield-sword-outline" :label="$t('campaignSettings.tabs.combat')" />
        </q-tabs>
      </div>

      <div class="panels-wrapper">
        <q-tab-panels v-model="tab" animated keep-alive>
          <q-tab-panel name="general">
            <CampaignGeneralTab v-model:name="name" v-model:dirty="generalDirty" :campaign-id="campaignId" />
          </q-tab-panel>
          <q-tab-panel name="players">
            <CampaignPlayersTab
              v-model:settings="settings"
              :campaign-id="campaignId"
              :saving-settings="savingSettings"
              @save-settings="saveSettings"
            />
          </q-tab-panel>
          <q-tab-panel name="system">
            <CampaignSystemTab />
          </q-tab-panel>
          <q-tab-panel name="combat">
            <CampaignCombatTab
              v-model:settings="settings"
              :saving-settings="savingSettings"
              @save-settings="saveSettings"
            />
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { parseCampaignSettings } from 'src/interfaces/api/world/campaignSettings';
import dialog from 'src/plugin/dialog';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import CampaignGeneralTab from './settings/CampaignGeneralTab.vue';
import CampaignPlayersTab from './settings/CampaignPlayersTab.vue';
import CampaignSystemTab from './settings/CampaignSystemTab.vue';
import CampaignCombatTab from './settings/CampaignCombatTab.vue';

/** GM settings of the current campaign. Each tab saves its own part. */
const props = defineProps<{ campaignId: string | null }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef } = useDialogPluginComponent();
const { t: $t } = useI18n();
const campaignStore = CampaignStore();

const tab = ref<'general' | 'players' | 'system' | 'combat'>('general');
const name = ref(campaignStore.currentCampaign?.name ?? '');
const generalDirty = ref(false);
const rootRef = ref<HTMLElement | null>(null);

// Permissions (players tab) and combat options (combat tab) are one settings document.
const settings = ref(parseCampaignSettings(campaignStore.currentCampaign?.settingsJson));
const savedSettings = computed(() => JSON.stringify(parseCampaignSettings(campaignStore.currentCampaign?.settingsJson)));
const settingsDirty = computed(() => JSON.stringify(settings.value) !== savedSettings.value);
const savingSettings = ref(false);

async function saveSettings() {
  if (!props.campaignId) return;
  savingSettings.value = true;
  try {
    await campaignStore.updateSettings(props.campaignId, settings.value);
  } finally {
    savingSettings.value = false;
  }
}

const confirming = ref(false);
/** The cross or Escape: asks first when a tab holds changes that were not saved. */
function requestClose() {
  if (!generalDirty.value && !settingsDirty.value) { dialogRef.value?.hide(); return; }
  confirming.value = true;
  dialog.showDialog($t('common.discardTitle'), $t('common.discardMsg'), $t('common.discardBtn'),
    () => { confirming.value = false; dialogRef.value?.hide(); }, undefined, $t('common.cancel'),
    () => { confirming.value = false; });
}

// Escape (the dialog is persistent): only when this dialog is the top one (no list, confirmation
// or rules sheet open above it).
useEscapeToCancel(requestClose, () => {
  if (confirming.value || document.querySelector('.q-menu')) return true;
  const dialogs = document.querySelectorAll('.q-dialog');
  const top = dialogs[dialogs.length - 1];
  return !rootRef.value || !top || !top.contains(rootRef.value);
});
</script>

<style scoped lang="scss">
.campaign-settings-dialog {
  width: 640px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}
.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}
.header-info { flex: 1; }
.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}
.header-subtitle {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
}
.dialog-tabs {
  padding: 0 16px;
  background: rgba(99, 102, 241, 0.04);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;

  :deep(.q-tabs__indicator) { background: #6366F1; height: 2px; }
  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 38px;
    padding: 0 12px;
  }
  :deep(.q-tab--active) { color: #A78BFA; }
  :deep(.q-tab:not(.q-tab--active):hover) { color: rgba(165, 180, 252, 0.80); }
  :deep(.q-tab__icon) { font-size: 16px; }
}
.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  :deep(.q-tab-panels) { background: transparent; }
  :deep(.q-tab-panel) { padding: 0; background: transparent; }
}
</style>
