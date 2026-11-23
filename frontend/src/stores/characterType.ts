import { defineStore, acceptHMRUpdate } from 'pinia';
import type { CharacterTypeDto } from 'src/interfaces/api/world/characterTypeDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

const baseUrl = 'characterType';

export const CharacterTypeStore = defineStore('characterType', {
  state: () => ({
    characterTypes: [] as CharacterTypeDto[],
  }),

  getters: {
    getCharacterTypes: (state) => state.characterTypes,
  },

  actions: {
    async fetchAll() {
      try {
        const { data } = await api.get(`${baseUrl}/all`);
        this.characterTypes = data as CharacterTypeDto[];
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
    /** Loads the list; throws on failure (the caller shows it). */
    async load() {
      const { data } = await api.get(`${baseUrl}/all`);
      this.characterTypes = data as CharacterTypeDto[];
    },

    /** Throws on failure (name taken, empty...): the admin page keeps the input and shows why. */
    async createType(name: string) {
      await api.post(`${baseUrl}`, { name });
      await this.load();
    },

    async renameType(id: string, name: string) {
      await api.put(`${baseUrl}`, { id, name });
      await this.load();
    },

    /** Refused by the server (409) while characters use the type. */
    async removeType(id: string) {
      await api.delete(`${baseUrl}/${id}`);
      await this.load();
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(CharacterTypeStore, import.meta.hot));
}
