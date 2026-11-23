import { defineStore, acceptHMRUpdate } from 'pinia';
import type { ExplorationHistoryDto } from 'src/interfaces/api/exploration/explorationHistoryDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

export const ExplorationHistoryStore = defineStore('explorationHistory', {
  state: () => ({}),

  getters: {},

  actions: {
    async fetchExploration(characterId: string, mapStageId: string) {
      try {
        const { data } = await api.get(`exploration-history/${characterId}/${mapStageId}`);

        // 204 = no history yet.
        return (data || null) as ExplorationHistoryDto | null;
      } catch (error: unknown) {
        // 404 = aucun historique existant, c'est normal
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;

        let errorMessage = t('notify.exploration.loadError');
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            errorMessage = response.message;
          } else if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            errorMessage = messages;
          }
        } else if (error instanceof Error) {
          errorMessage = error.message;
        }

        notify.errorNotify(errorMessage);
        return null;
      }
    },

    async saveExploration(exploration: ExplorationHistoryDto) {
      try {
        const { data } = await api.post('exploration-history/save', exploration);

        return data;
      } catch (error: unknown) {
        let errorMessage = t('notify.exploration.saveError');
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            errorMessage = response.message;
          } else if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            errorMessage = messages;
          }
        } else if (error instanceof Error) {
          errorMessage = error.message;
        }

        notify.errorNotify(errorMessage);
        throw error;
      }
    },

    async updateExploration(exploration: ExplorationHistoryDto) {
      try {
        const { data } = await api.put('exploration-history', exploration);
        return data;
      } catch (error: unknown) {
        let errorMessage = t('notify.exploration.updateError');
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            errorMessage = response.message;
          } else if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            errorMessage = messages;
          }
        } else if (error instanceof Error) {
          errorMessage = error.message;
        }

        notify.errorNotify(errorMessage);
        throw error;
      }
    },

    /** Silent cleanup after a token is removed: nothing explored yet (404) is not an error. */
    async forgetExploration(characterId: string, mapStageId: string) {
      try {
        await api.delete(`exploration-history/${characterId}/${mapStageId}`);
      } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return;
        console.warn('[Exploration] cleanup failed', error);
      }
    },
    async deleteExploration(characterId: string, mapStageId: string) {
      try {
        await api.delete(`exploration-history/${characterId}/${mapStageId}`);

        notify.doneNotify(t('notify.exploration.deleted'));
      } catch (error: unknown) {
        let errorMessage = t('notify.exploration.deleteError');
        if (axios.isAxiosError(error)) {
          const response = error.response?.data;
          if (response?.message) {
            errorMessage = response.message;
          } else if (response?.errors) {
            const messages = Object.entries(response.errors)
              .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
              .join('\n');
            errorMessage = messages;
          }
        } else if (error instanceof Error) {
          errorMessage = error.message;
        }

        notify.errorNotify(errorMessage);
        throw error;
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(ExplorationHistoryStore, import.meta.hot));
}
