import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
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

    async createCharacter(characterDto: CharacterDto, campaignId?: string) {
      try {
        const { data } = await api.post(`${baseUrl}`, characterDto);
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
    async updateCharacter(characterDto: CharacterDto, campaignId?: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, characterDto);
        if (campaignId) {
          await this.fetchAllByCampaign(campaignId);
        } else {
          await this.fetchAll();
        }
        notify.doneNotify(data.message ?? t('notify.campaign.updated'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            notify.errorNotify(response.message);
            return;
          }
          if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            notify.errorNotify(messages);
            return;
          }
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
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
