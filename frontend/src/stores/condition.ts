import { defineStore, acceptHMRUpdate } from 'pinia';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

export const ConditionStore = defineStore('condition', {
  state: () => ({
    definitions: [] as ConditionDefinitionDto[],
    loaded: false,
  }),

  actions: {
    async fetchDefinitions() {
      try {
        const { data } = await api.get('admin/conditions');
        this.definitions = data as ConditionDefinitionDto[];
        this.loaded = true;
        return true;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.http', { status: error.response?.status ?? '' }));
        }
        return false;
      }
    },

    async createDefinition(dto: Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt'>) {
      try {
        const { data } = await api.post('admin/conditions', dto);
        this.definitions.push(data as ConditionDefinitionDto);
        notify.doneNotify(t('notify.condition.created'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },

    async updateDefinition(id: string, dto: Partial<ConditionDefinitionDto>) {
      try {
        const { data } = await api.put(`admin/conditions/${id}`, dto);
        const idx = this.definitions.findIndex((d) => d.id === id);
        if (idx !== -1) this.definitions[idx] = data as ConditionDefinitionDto;
        notify.doneNotify(t('notify.condition.updated'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },

    async deleteDefinition(id: string) {
      try {
        await api.delete(`admin/conditions/${id}`);
        this.definitions = this.definitions.filter((d) => d.id !== id);
        notify.doneNotify(t('notify.condition.deleted'));
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('errors.generic'));
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(ConditionStore, import.meta.hot));
}
