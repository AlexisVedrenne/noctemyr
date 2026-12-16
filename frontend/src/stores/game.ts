import { defineStore, acceptHMRUpdate } from 'pinia';
import { CampaignStore } from './campaign';
import { CharacterStore } from './character';
import { CharacterTypeStore } from './characterType';
import { MapStore } from './map';
import { JournalStore } from './journal';
import { CombatStore } from './combat';
import { ChatStore } from './chat';

// GameStore orchestrates the other stores; it holds no domain data
export const GameStore = defineStore('game', {
  state: () => ({}),
  getters: {},
  actions: {
    /**
     * Loads a game. Throws when the campaign cannot be read (refused, unknown, server error):
     * the page shows that instead of an empty map. The previous game's maps, role and players are
     * forgotten first, so they never show under this campaign's name.
     */
    async init(campaignId: string) {
      const campaignStore = CampaignStore();
      const mapStore = MapStore();
      mapStore.reset();
      campaignStore.$patch({ currentCampaign: null, currentCampaignId: null, myRole: null, currentPlayers: [] });
      await campaignStore.load(campaignId);
      await mapStore.fetchAll(campaignId);
      await CharacterStore().fetchAllByCampaign(campaignId);
      // Types offered for its characters: those of its world's owner.
      await CharacterTypeStore().fetchForCampaign(campaignId);
      await campaignStore.fetchAllPlayerInCampaign();
      await JournalStore().fetchByCampaign(campaignId);
      await CombatStore().fetchActive(campaignId);
    },

    /**
     * Reloads what realtime events would have changed while the connection was down.
     * The GM keeps the map / stage they were looking at; a player follows the active stage,
     * or `preferStageId` (their own level) when given.
     */
    async resync(campaignId: string, keepCurrentStage: boolean, preferStageId: string | null = null) {
      const campaignStore = CampaignStore();
      const mapStore = MapStore();
      try {
        await campaignStore.load(campaignId);
      } catch {
        return; // still unreachable: the next reconnection tries again
      }
      await campaignStore.fetchMyRole(campaignId);
      await mapStore.fetchAll(campaignId, { followActive: !keepCurrentStage, preferStageId });
      await CharacterStore().fetchAllByCampaign(campaignId);
      // Types offered for its characters: those of its world's owner.
      await CharacterTypeStore().fetchForCampaign(campaignId);
      await campaignStore.fetchAllPlayerInCampaign();
      await JournalStore().fetchByCampaign(campaignId);
      await CombatStore().fetchActive(campaignId);
      await ChatStore().fetchByCampaign(campaignId);
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(GameStore, import.meta.hot));
}
