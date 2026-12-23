import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCampaignStatus } from 'src/composables/game/useCampaignStatus';
import { useGameView } from 'src/composables/game/useGameView';
import session from 'src/plugin/localStorage';
import { CampaignStore } from 'src/stores/campaign';
import type { GameLoadStatus } from './types';

/** Who plays, on which screen, and the state of the campaign: role, status, GM's "prepare" mode. */
export function useGameSession() {
  const campaign = CampaignStore();

  // Route / router
  const route = useRoute();
  const router = useRouter();
  // Phones and touch tablets open the companion (no map), unless this device chose the map.
  const { wantsCompanion, choose: chooseView } = useGameView();
  function openCompanion() {
    chooseView('companion');
    void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
  }
  if (wantsCompanion.value) {
    void router.replace({ name: 'gameCampaignMobile', params: { id: route.params.id } });
  }

  // Identity
  const isMJ = computed(() => campaign.myRole === 'Owner' || campaign.myRole === 'GameMaster');
  const currentUserId = computed(() => session.getUser()?.id ?? null);

  // Loading: 'ready' once the campaign and the user's role are known; otherwise a full screen says why.
  const loadState = ref<GameLoadStatus>('loading');

  // Campaign status (players get a toast on pause / resume)
  const { campaignStatus, campaignStatusLabel, changeStatus } = useCampaignStatus({
    isMJ: () => isMJ.value,
    isReady: () => loadState.value === 'ready',
  });
  // GM's "prepare" mode (tool dock): building tools, editable portals / pins / spawn point.
  // A campaign in preparation starts in it; the GM can prepare during a session too.
  // (The raw status: `campaignStatus` reads "Preparation" until the campaign is loaded.)
  const prepMode = ref(false);
  watch(() => campaign.currentCampaign?.status, (s) => { if (s === 'Preparation') prepMode.value = true; }, { immediate: true });
  const buildMode = computed(() => isMJ.value && prepMode.value);

  return { openCompanion, isMJ, currentUserId, loadState, campaignStatus, campaignStatusLabel, changeStatus, prepMode, buildMode };
}
