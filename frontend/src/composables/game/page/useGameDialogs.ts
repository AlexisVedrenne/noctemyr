import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import GameShortcutsDialog from 'src/components/game/hud/GameShortcutsDialog.vue';
import { useQuasar } from 'quasar';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import MapStageConfigDialog from 'src/components/map/MapStageConfigDialog.vue';

/** Windows opened from the bars of the game. */
export function useGameDialogs(isMJ: () => boolean) {
  const campaign = CampaignStore();
  const map = MapStore();
  // "?" and the bar's keyboard button: the shortcuts window.
  const $q = useQuasar();
  function openShortcuts() {
    $q.dialog({ component: GameShortcutsDialog, componentProps: { isMJ: isMJ() } });
  }

  // Configuration of the level being looked at (from the "no image" notice).
  function openCurrentStageConfig() {
    if (!map.currentStage) return;
    $q.dialog({ component: MapStageConfigDialog, componentProps: { stage: map.currentStage, idMap: map.currentMapId ?? undefined } });
  }

  // Campaign settings
  function openCampaignSettings() {
    $q.dialog({ component: CampaignSettingsDialog, componentProps: {
      campaignId: campaign.currentCampaignId,
    } });
  }

  return { openShortcuts, openCurrentStageConfig, openCampaignSettings };
}
