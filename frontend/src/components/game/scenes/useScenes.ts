import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import MapForm from 'src/components/form/map/MapForm.vue';
import MapStageForm from 'src/components/form/map/MapStageForm.vue';
import MapConfigDialog from 'src/components/map/MapConfigDialog.vue';
import MapExportDialog from 'src/components/map/MapExportDialog.vue';
import MapStageConfigDialog from 'src/components/map/MapStageConfigDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

/** Actions of the Maps panel on a map or a level: view, show to the players, create, configure, delete. */
export function useScenes() {
  const { t } = useI18n();
  const $q = useQuasar();
  const campaign = CampaignStore();
  const mapStore = MapStore();

  function hasPlayers(m: MapDto): boolean {
    return !!m.stages?.some((s) => s.id === mapStore.activatedStageId);
  }

  function isViewed(mapId: string, s: MapStageDto) {
    return mapId === mapStore.currentMapId && s.level === mapStore.currentStageLevel;
  }

  /** Shows a level to the GM only; the players stay where they are. */
  function viewStage(mapId: string, level: number) {
    if (mapStore.currentMapId !== mapId) mapStore.setCurrentMap(mapId);
    mapStore.currentStageLevel = level;
  }

  async function onActivateStage(s: MapStageDto) {
    await mapStore.activateStageForAll(s.id);
  }

  /** The new map opens for the GM (its first level may already have its image). */
  function onCreateMap() {
    $q.dialog({ component: MapForm }).onOk((id: string) => {
      if (id) mapStore.setCurrentMap(id);
    });
  }
  function onAddStage(mapId: string) {
    // The store reloads the maps itself after creating the level.
    $q.dialog({ component: MapStageForm, componentProps: { idMap: mapId } });
  }

  function onConfigureMap(m: MapDto) {
    $q.dialog({ component: MapConfigDialog, componentProps: { map: m } });
  }

  function onConfigureStage(m: MapDto, s: MapStageDto) {
    $q.dialog({ component: MapStageConfigDialog, componentProps: { stage: s, idMap: m.id } });
  }

  /** Runs a deletion; a refusal is shown (the store throws). */
  async function runDelete(action: () => Promise<void>) {
    try {
      await action();
    } catch (e) {
      notify.errorNotify(apiErrorMessage(e));
    }
  }

  /** A map takes all its levels with it: say what goes, and that the players move; type its name. */
  function onDeleteMap(m: MapDto) {
    const name = m.name ?? '';
    const consequences = [
      t('game.scenesPanel.deleteMapLevels', m.stages?.length ?? 0),
      t('game.scenesPanel.deleteMapMedia'),
    ];
    if (hasPlayers(m)) consequences.push(t('game.scenesPanel.deletePlayersMoved'));
    $q.dialog({
      component: ConfirmDeleteDialog,
      componentProps: {
        title: t('game.scenesPanel.deleteMapTitle'),
        message: t('game.scenesPanel.deleteMapMsg', { name }),
        confirmLabel: t('game.scenesPanel.deleteMapBtn'),
        consequences,
        confirmName: name,
      },
    }).onOk(() => {
      const campaignId = campaign.currentCampaignId;
      if (campaignId) void runDelete(() => mapStore.deleteMap(m.id, campaignId));
    });
  }

  function onExportImport() {
    $q.dialog({ component: MapExportDialog }).onOk(() => {
      if (campaign.currentCampaignId) void mapStore.fetchAll(campaign.currentCampaignId);
    });
  }

  function onDeleteStage(m: MapDto, s: MapStageDto) {
    const consequences = [t('game.scenesPanel.deleteLevelContent'), t('game.scenesPanel.deleteLevelFog')];
    if (s.id === mapStore.activatedStageId) consequences.push(t('game.scenesPanel.deletePlayersMoved'));
    if ((m.stages?.length ?? 0) <= 1) consequences.push(t('game.scenesPanel.deleteLastLevel'));
    $q.dialog({
      component: ConfirmDeleteDialog,
      componentProps: {
        title: t('game.scenesPanel.deleteStageTitle'),
        message: t('game.scenesPanel.deleteStageMsg', { name: s.name, map: m.name }),
        confirmLabel: t('game.scenesPanel.deleteStageBtn'),
        consequences,
      },
    }).onOk(() => {
      const campaignId = campaign.currentCampaignId;
      if (campaignId) void runDelete(() => mapStore.deleteStage(s.id, campaignId));
    });
  }

  return {
    hasPlayers, isViewed, viewStage, onActivateStage, onCreateMap, onAddStage, onConfigureMap, onConfigureStage, onDeleteMap,
    onExportImport, onDeleteStage,
  };
}
