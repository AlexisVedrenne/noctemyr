<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile>
    <div ref="rootRef" class="seuil-dialog campaign-settings-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="$t('campaignSettings.title')"
        :subtitle="name || $t('campaignSettings.defaultName')"
        :title-id="titleId"
        icon="mdi-cog-outline"
        @close="requestClose"
      />

      <div class="dialog-tabs">
        <q-tabs v-model="tab" align="left" inline-label no-caps outside-arrows mobile-arrows>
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
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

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
const titleId = `settings-${Math.random().toString(36).slice(2, 8)}`;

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

<style scoped>
/* The window look is .seuil-dialog (seuil.css), the same in the game. */
.campaign-settings-dialog { width: 680px; }
.dialog-tabs { padding: 0 8px; flex-shrink: 0; }
.dialog-tabs :deep(.q-tab) { padding: 0 12px; }
.dialog-tabs :deep(.q-tab__icon) { font-size: 18px; }
.panels-wrapper { flex: 1; min-height: 0; overflow-y: auto; }
.panels-wrapper :deep(.q-tab-panel) { padding: 0; background: transparent; }
</style>
