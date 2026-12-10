import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CharacterDto, AvailableCharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';
import axios from 'axios';
import { WorldStore } from './world';

const baseUrl = 'character';

export const CharacterStore = defineStore('character', {
  state: () => ({
    ownedCharacters: [] as CharacterDto[],
    currentCharacters: [] as CharacterDto[],
    loreCharacters: [] as CharacterDto[],
    folders: [] as CharacterFolderDto[],
  }),

  getters: {
    getOwnedCharacters: (state) => state.ownedCharacters,
    getCharacters: (state) => state.currentCharacters,
    getLoreCharacters: (state) => state.loreCharacters,
    getFolders: (state) => state.folders,
  },

  actions: {
    async fetchAllByWorld(worldId: string) {
      try {
        const { data } = await api.get(`world/${worldId}/characters`);
        this.loreCharacters = data as CharacterDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },

    async fetchLoreByWorld(worldId: string) {
      try {
        const { data } = await api.get(`world/${worldId}/characters/lore`);
        this.loreCharacters = data as CharacterDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },

    /** The characters of a campaign, without touching the game's list (home page). Throws on failure. */
    async listByCampaign(campaignId: string): Promise<CharacterDto[]> {
      const { data } = await api.get<CharacterDto[]>(`${baseUrl}/all/campaign/${campaignId}`);
      return data;
    },

    async fetchAllByCampaign(campaignId: string) {
      try {
        const { data } = await api.get(`${baseUrl}/all/campaign/${campaignId}`);
        this.currentCharacters = data as CharacterDto[];
      } catch (error: unknown) {
        // 4éé?ééé Gestion des erreurs
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;

          // Si un message simple est renvoyǸ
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
    async fetch(id: string) {
      try {
        const { data } = await api.get(`${baseUrl}/${id}`);
        return data;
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
    async fetchAll() {
      try {
        const { data } = await api.get(`${baseUrl}/all`);
        this.ownedCharacters = data;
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
    async fetchFolders(campaignId: string) {
      try {
        const { data } = await api.get(`${baseUrl}/folders/campaign/${campaignId}`);
        this.folders = data as CharacterFolderDto[];
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        }
      }
    },

    async createFolder(campaignId: string, name: string, parentFolderId?: string | null) {
      try {
        await api.post(`${baseUrl}/folders`, { id: undefined, campaignId, name, parentFolderId: parentFolderId ?? null });
        await this.fetchFolders(campaignId);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        }
      }
    },

    async updateFolder(folder: CharacterFolderDto) {
      try {
        await api.put(`${baseUrl}/folders`, folder);
        await this.fetchFolders(folder.campaignId);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        }
      }
    },

    async deleteFolder(folderId: string, campaignId: string) {
      try {
        await api.delete(`${baseUrl}/folders/${folderId}`);
        await this.fetchFolders(campaignId);
        // Sous-dossiers supprimés en cascade + persos remis hors dossier côté serveur
        await this.fetchAllByCampaign(campaignId);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message || t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        }
      }
    },

    /**
     * Creates a character; a refusal or a failure is thrown (the dialog shows it and stays open).
     * Returns the new character.
     */
    async createCharacter(characterDto: CharacterDto, campaignId?: string): Promise<CharacterDto> {
      const { data } = await api.post<{ dto: CharacterDto; message?: string }>(`${baseUrl}`, characterDto);
      if (campaignId) {
        await this.fetchAllByCampaign(campaignId);
      } else {
        await this.fetchAll();
      }
      if (data.message) notify.doneNotify(data.message);
      return data.dto;
    },
    /**
     * Saves a character; a refusal or a failure is thrown (the caller shows it). From a campaign
     * (`campaignId`), the server writes that campaign's Actors folder and, for a shared character
     * whose sync is off there, that campaign's own settings.
     */
    async updateCharacter(characterDto: CharacterDto, campaignId?: string) {
      const { data } = await api.put<{ message?: string }>(`${baseUrl}`, characterDto, { params: campaignId ? { campaignId } : undefined });
      if (campaignId) {
        await this.fetchAllByCampaign(campaignId);
      } else {
        await this.fetchAll();
      }
      if (data.message) notify.doneNotify(data.message);
    },
    /**
     * Moves a character into a folder (null = out of any folder). A failure is shown and the list
     * reloaded; returns false.
     */
    async moveToFolder(character: CharacterDto, folderId: string | null, campaignId: string): Promise<boolean> {
      try {
        await this.updateCharacter({ ...character, folderId } as CharacterDto, campaignId);
        return true;
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
        await this.fetchAllByCampaign(campaignId);
        return false;
      }
    },
    /** Characters of the world's campaigns this GM runs that are not in this campaign. Thrown on failure. */
    async fetchAvailable(campaignId: string): Promise<AvailableCharacterDto[]> {
      const { data } = await api.get<AvailableCharacterDto[]>(`${baseUrl}/campaign/${campaignId}/available`);
      return data;
    },

    /** Adds a character of another campaign of the world (the same character, never a copy). Thrown on failure. */
    async addToCampaign(characterId: string, campaignId: string, addOwnerAsPlayer: boolean) {
      const { data } = await api.post<{ dto: CharacterDto; message?: string }>(
        `${baseUrl}/${characterId}/campaign/${campaignId}`, { addOwnerAsPlayer },
      );
      await this.fetchAllByCampaign(campaignId);
      if (data.message) notify.doneNotify(data.message);
      return data.dto;
    },

    /** Takes a shared character out of this campaign (it stays in the others). Failure shown. */
    async removeFromCampaign(characterId: string, campaignId: string) {
      try {
        const { data } = await api.delete<{ message?: string }>(`${baseUrl}/${characterId}/campaign/${campaignId}`);
        await this.fetchAllByCampaign(campaignId);
        if (data.message) notify.doneNotify(data.message);
      } catch (error: unknown) {
        notify.errorNotify(apiErrorMessage(error));
      }
    },

    /** Turns the sync of a shared character on / off in this campaign. Thrown on failure. */
    async setSync(characterId: string, campaignId: string, isSynced: boolean): Promise<CharacterDto> {
      const { data } = await api.put<CharacterDto>(`${baseUrl}/${characterId}/sync`, { isSynced }, { params: { campaignId } });
      const i = this.currentCharacters.findIndex((c) => c.id === characterId);
      if (i >= 0) this.currentCharacters.splice(i, 1, data);
      return data;
    },

    async deleteCharacter(id: string, campaignId?: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/${id}`);
        const worldStore = WorldStore();
        await worldStore.fetchAll();
        if (campaignId) {
          await this.fetchAllByCampaign(campaignId);
        } else {
          await this.fetchAll();
        }
        notify.doneNotify(data.message);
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
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(CharacterStore, import.meta.hot));
}
