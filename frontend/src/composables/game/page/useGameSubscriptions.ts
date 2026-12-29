import { useRealtimeTokens } from 'src/composables/realtime/useRealtimeTokens';
import { useRealtimeCampaign } from 'src/composables/realtime/useRealtimeCampaign';
import { useRealtimeStageUpdates } from 'src/composables/realtime/useRealtimeMapStages';
import { useRealtimeCombat } from 'src/composables/realtime/useRealtimeCombat';
import { useRealtimeJournal } from 'src/composables/realtime/useRealtimeJournal';
import { useRealtimeNotes } from 'src/composables/realtime/useRealtimeNotes';
import { useRealtimeQuickActions } from 'src/composables/realtime/useRealtimeQuickActions';
import { CampaignStore } from 'src/stores/campaign';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';

/** Realtime changes of the campaign and of the level shown, written to the stores. */
export function useGameSubscriptions(isMJ: () => boolean): void {
  const campaign = CampaignStore();
  const map = MapStore();
  const tokenStore = TokenStore();

  useRealtimeTokens(() => map.currentStage?.id ?? null, tokenStore);
  useRealtimeCampaign(() => campaign.currentCampaignId);
  useRealtimeStageUpdates(() => map.currentStage?.id ?? null, map);
  useRealtimeCombat(() => campaign.currentCampaignId);
  useRealtimeJournal(() => campaign.currentCampaignId, () => isMJ());
  useRealtimeNotes(() => campaign.currentCampaignId);
  useRealtimeQuickActions(() => campaign.currentCampaignId);
}
