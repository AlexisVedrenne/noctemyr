import { ref, computed, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { fetchPlayerStageId, usePlayerStage } from 'src/composables/game/usePlayerStage';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { GameStore } from 'src/stores/game';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { CombatStore } from 'src/stores/combat';
import { EncounterStore } from 'src/stores/encounterTemplate';
import { ConditionStore } from 'src/stores/condition';
import { MapPinStore } from 'src/stores/mapPin';
import { realtime } from 'src/boot/realtime';
import type { useGameAudio } from 'src/composables/audio/useGameAudio';
import type { GameLoadStatus } from './types';

interface EntryDeps {
  loadState: Ref<GameLoadStatus>;
  isMJ: () => boolean;
  startStageAudio: ReturnType<typeof useGameAudio>['startStageAudio'];
  resumePlaylist: ReturnType<typeof useGameAudio>['resumePlaylist'];
}

/** Opening of the game (the order of its steps matters) and reload after a connection loss. */
export function useGameEntry({ loadState, isMJ, startStageAudio, resumePlaylist }: EntryDeps) {
  const { t } = useI18n();
  const route = useRoute();
  const game = GameStore();
  const campaign = CampaignStore();
  const map = MapStore();
  const conditionStore = ConditionStore();
  const combatStore = CombatStore();
  const encounterStore = EncounterStore();
  const pinStore = MapPinStore();
  const loadError = ref('');

  const loadScreen = computed<'error' | 'forbidden' | 'noMap' | null>(() => {
    if (loadState.value === 'error' || loadState.value === 'forbidden') return loadState.value;
    if (loadState.value === 'ready' && !map.currentStage) return 'noMap';
    return null;
  });

  // Back from a connection loss (or a late first connection): reload what realtime events may have
  // changed meanwhile. The GM keeps the stage they were looking at.
  watch(realtime.resyncs, async () => {
    const id = campaign.currentCampaignId;
    if (!id || loadState.value !== 'ready') return;
    // A player goes back to their own level (same rule as when the page opens), in one view change.
    const playerStageId = isMJ() ? null : await fetchPlayerStageId(id);
    await game.resync(id, isMJ(), playerStageId);
    const stageId = map.currentStage?.id;
    if (stageId) {
      void realtime.requestStageSnapshot(stageId);
      await pinStore.fetchByStage(stageId);
    }
    notify.infoNotify(t('game.connection.restored'));
  });

  // Player: their own level at opening (`usePlayerStage`); the GM keeps the active stage.
  const { restorePlayerStage: restoreOwnStage, rememberPlayerStage } = usePlayerStage();
  async function restorePlayerStage(id: string) {
    if (!isMJ()) await restoreOwnStage(id);
  }

  /** Loads the campaign; on failure the page shows why (with "Retry" when it can help). */
  async function loadCampaign(id: string): Promise<boolean> {
    loadState.value = 'loading';
    try {
      await game.init(id);
      return true;
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      loadState.value = status === 403 || status === 404 ? 'forbidden' : 'error';
      loadError.value = apiErrorMessage(error);
      return false;
    }
  }

  async function enterGame(id: string) {
    // 1. Campaign data (maps, stages, characters…), then the audio of the stage shown.
    if (!(await loadCampaign(id))) return;
    const initialStage = map.currentStage;
    if (initialStage) startStageAudio(initialStage);
    void resumePlaylist(id);

    // 2. Role, combat, encounters, condition definitions.
    if (campaign.currentCampaignId) {
      await campaign.fetchMyRole(campaign.currentCampaignId);
      await combatStore.fetchActive(campaign.currentCampaignId);
      // Encounter templates are GM-only (the endpoint refuses players); the role is known at this point.
      if (isMJ()) await encounterStore.fetchByCampaign(campaign.currentCampaignId);
    }
    if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
    loadState.value = 'ready';

    // 3. Player: restore the stage of their token, then start remembering it (order matters).
    await restorePlayerStage(id);
    rememberPlayerStage(id);

    // 4. Realtime (handlers are already registered at setup by useGameRealtimeHandlers).
    try {
      await realtime.start();
    } catch (e) {
      console.warn('[Realtime] start failed', e);
    }

    // 5. Initial stage content: tokens/walls/lights via snapshot, pins via REST.
    const stageId = map.currentStage?.id;
    if (stageId) {
      void realtime.requestStageSnapshot(stageId);
      await pinStore.fetchByStage(stageId);
    }
  }

  function retryLoad() {
    void enterGame(route.params.id as string);
  }

  return { loadError, loadScreen, enterGame, retryLoad };
}
