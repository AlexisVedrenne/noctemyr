import { defineStore, acceptHMRUpdate } from 'pinia';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

export const LoreStore = defineStore('lore', {
  state: () => ({
    articles: [] as LoreArticleDto[],
    characterArticles: [] as LoreArticleDto[],
    loading: false,
  }),

  actions: {
    async fetchByWorld(worldId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`world/${worldId}/lore`);
        this.articles = data as LoreArticleDto[];
      } catch (error) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async fetchByCharacter(worldId: string, characterId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`world/${worldId}/lore/character/${characterId}`);
        this.characterArticles = data as LoreArticleDto[];
      } catch (error) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async createArticle(worldId: string, payload: { title: string; content: string; isPublic: boolean; tags: string[]; order: number; characterId?: string }) {
      try {
        const { data } = await api.post(`world/${worldId}/lore`, payload);
        if (data?.dto) {
          const dto = data.dto as LoreArticleDto;
          if (dto.characterId) this.characterArticles.push(dto);
          else this.articles.push(dto);
        }
        return data?.dto as LoreArticleDto;
      } catch (error) {
        handleApiError(error);
      }
    },

    async updateArticle(worldId: string, id: string, payload: { title: string; content: string; isPublic: boolean; tags: string[]; order: number }) {
      try {
        const { data } = await api.put(`world/${worldId}/lore/${id}`, payload);
        if (data?.dto) {
          const dto = data.dto as LoreArticleDto;
          const inChar = this.characterArticles.findIndex((a) => a.id === id);
          if (inChar !== -1) { this.characterArticles[inChar] = dto; return dto; }
          const idx = this.articles.findIndex((a) => a.id === id);
          if (idx !== -1) this.articles[idx] = dto;
        }
        return data?.dto as LoreArticleDto;
      } catch (error) {
        handleApiError(error);
      }
    },

    async deleteArticle(worldId: string, id: string) {
      try {
        await api.delete(`world/${worldId}/lore/${id}`);
        this.articles = this.articles.filter((a) => a.id !== id);
        this.characterArticles = this.characterArticles.filter((a) => a.id !== id);
      } catch (error) {
        handleApiError(error);
      }
    },

    clear() {
      this.articles = [];
      this.characterArticles = [];
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (msg) { notify.errorNotify(msg); return; }
    notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  } else {
    notify.errorNotify(t('errors.unknown'));
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(LoreStore, import.meta.hot));
}
