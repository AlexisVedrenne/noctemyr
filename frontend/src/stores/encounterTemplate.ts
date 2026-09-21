import { defineStore, acceptHMRUpdate } from 'pinia';
import type { EncounterTemplateDto } from 'src/interfaces/api/encounter/encounterTemplateDto';
import type { CreateEncounterTemplateDto } from 'src/interfaces/api/encounter/createEncounterTemplateDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

export const EncounterStore = defineStore('encounter', {
  state: () => ({
    templates: [] as EncounterTemplateDto[],
    loading: false,
    spawning: false,
  }),

  actions: {
    async fetchByCampaign(campaignId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`campaign/${campaignId}/encounter-templates`);
        this.templates = data as EncounterTemplateDto[];
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async create(campaignId: string, dto: CreateEncounterTemplateDto) {
      try {
        const { data } = await api.post(`campaign/${campaignId}/encounter-templates`, dto);
        const created = data as EncounterTemplateDto;
        this.templates.push(created);
        return created;
      } catch (error: unknown) {
        handleApiError(error);
        return null;
      }
    },

    async update(campaignId: string, templateId: string, dto: CreateEncounterTemplateDto) {
      try {
        const { data } = await api.put(
          `campaign/${campaignId}/encounter-templates/${templateId}`,
          dto,
        );
        const updated = data as EncounterTemplateDto;
        const idx = this.templates.findIndex((t) => t.id === templateId);
        if (idx !== -1) this.templates[idx] = updated;
        return updated;
      } catch (error: unknown) {
        handleApiError(error);
        return null;
      }
    },

    async delete(campaignId: string, templateId: string) {
      try {
        await api.delete(`campaign/${campaignId}/encounter-templates/${templateId}`);
        this.templates = this.templates.filter((t) => t.id !== templateId);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    async spawn(
      campaignId: string,
      templateId: string,
      payload: { stageId: string; originX: number; originY: number },
    ): Promise<TokenDto[]> {
      this.spawning = true;
      try {
        const { data } = await api.post(
          `campaign/${campaignId}/encounter-templates/${templateId}/spawn`,
          payload,
        );
        notify.doneNotify(t('notify.encounter.spawned'));
        return data as TokenDto[];
      } catch (error: unknown) {
        handleApiError(error);
        return [];
      } finally {
        this.spawning = false;
      }
    },

    reset() {
      this.templates = [];
      this.loading = false;
      this.spawning = false;
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;
    if (response?.message) {
      notify.errorNotify(response.message);
      return;
    }
    notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  } else {
    notify.errorNotify(t('errors.unknown'));
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(EncounterStore, import.meta.hot));
}
