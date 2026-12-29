import { realtime } from 'src/boot/realtime';
import clientId from 'src/plugin/clientId';
import { QuickActionStore } from 'src/stores/quickAction';

/** Shortcuts changed by the same user on another screen (the server sends them to nobody else). */
export function useRealtimeQuickActions(getCampaignId: () => string | null) {
  const store = QuickActionStore();
  realtime.setHandlers({
    onQuickActionsChanged: (campaignId, characterId, actions, originClientId) => {
      if (originClientId === clientId || getCampaignId() !== campaignId) return;
      store.set(characterId, campaignId, actions);
    },
  });
}
