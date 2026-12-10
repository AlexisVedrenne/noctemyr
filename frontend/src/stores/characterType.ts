import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';
import notify from 'src/plugin/notify';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';

const baseUrl = 'characterType';

/**
 * Character types belong to an account: each account manages its own (`characterTypes`, profile)
 * and a campaign uses those of its world's owner (`campaignTypes`, loaded with the game).
 */
export const CharacterTypeStore = defineStore('characterType', {
  state: () => ({
    // The user's own types (profile, "Types de personnage" tab).
    characterTypes: [] as CharacterTypeDto[],
    // Types of the open campaign: those of its world's owner.
    campaignTypes: [] as CharacterTypeDto[],
    campaignTypesOf: null as string | null,
  }),

  getters: {
    /** Types offered for the characters of the open campaign. */
    getCharacterTypes: (state) => state.campaignTypes,
  },

  actions: {
    /** The user's own types; a failure is shown. */
    async fetchAll() {
      try {
        await this.load();
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
      }
    },

    /** The user's own types; throws on failure (the caller shows it). */
    async load() {
      const { data } = await api.get<CharacterTypeDto[]>(`${baseUrl}/mine`);
      this.characterTypes = data;
    },

    /** Types of a campaign (its world owner's); a failure is shown. */
    async fetchForCampaign(campaignId: string) {
      try {
        const { data } = await api.get<CharacterTypeDto[]>(`${baseUrl}/campaign/${campaignId}`);
        this.campaignTypes = data;
        this.campaignTypesOf = campaignId;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
      }
    },

    /** Both lists after a change to the user's types (the campaign may use them). */
    async refreshAfterChange() {
      await this.load();
      if (this.campaignTypesOf) await this.fetchForCampaign(this.campaignTypesOf);
    },

    /** Creates one of the user's types; throws on failure (name taken, empty...). Returns it. */
    async createType(name: string): Promise<CharacterTypeDto> {
      const { data } = await api.post<{ dto: CharacterTypeDto }>(`${baseUrl}`, { name });
      await this.refreshAfterChange();
      return data.dto;
    },

    /** Throws on failure. */
    async renameType(id: string, name: string) {
      await api.put(`${baseUrl}`, { id, name });
      await this.refreshAfterChange();
    },

    /** A used type needs `replacementId`: its characters move there. Throws on failure. */
    async removeType(id: string, replacementId?: string | null) {
      await api.delete(`${baseUrl}/${id}`, { params: replacementId ? { replacementId } : undefined });
      await this.refreshAfterChange();
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(CharacterTypeStore, import.meta.hot));
}
