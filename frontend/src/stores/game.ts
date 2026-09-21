import { defineStore, acceptHMRUpdate } from 'pinia';
import { CampaignStore } from './campaign';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import axios from 'axios';
import { CharacterStore } from './character';
import { MapStore } from './map';
import { JournalStore } from './journal';
import { CombatStore } from './combat';

// GameStore now orchestrates other stores; it holds no domain data

export const GameStore = defineStore('game', {
  state: () => ({
    // no domain state here
  }),

  getters: {},

  actions: {
    async init(campaingId: string) {
      try {
        const campaignStore = CampaignStore();
        const mapStore = MapStore();
        const characterStore = CharacterStore();
        const journalStore = JournalStore();
        const combatStore = CombatStore();
        const campaign = await campaignStore.fetch(campaingId);
        await mapStore.fetchAll(campaign.id);
        await characterStore.fetchAllByCampaign(campaign.id);
        await campaignStore.fetchAllPlayerInCampaign();
        await journalStore.fetchByCampaign(campaign.id);
        await combatStore.fetchActive(campaign.id);
      } catch (error: unknown) {
        // 4️⃣ Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyé
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }

          // Si on a des erreurs de validation type ModelState
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');

            notify.errorNotify(messages);
            return;
          }

          // Si on a juste un statut sans message clair
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          // Autre erreur (Zod par ex.)
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    // no-op
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(GameStore, import.meta.hot));
}
