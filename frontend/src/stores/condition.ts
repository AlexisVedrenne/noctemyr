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

    /** Live update from the server (ConditionDefinitionSaved): add or replace, keep the order. */
    upsertDefinitionLocal(definition: ConditionDefinitionDto) {
      const idx = this.definitions.findIndex((d) => d.id === definition.id);
      if (idx === -1) this.definitions.push(definition);
      else this.definitions[idx] = { ...this.definitions[idx], ...definition };
      this.definitions.sort((a, b) => a.label.localeCompare(b.label));
    },
    removeDefinitionLocal(id: string) {
      this.definitions = this.definitions.filter((d) => d.id !== id);
    },
    /** Throws on failure: the condition dialog shows the message and keeps the form. */
    async createDefinition(dto: Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>) {
      const { data } = await api.post('admin/conditions', dto);
      this.definitions.push(data as ConditionDefinitionDto);
      this.definitions.sort((a, b) => a.label.localeCompare(b.label));
      notify.doneNotify(t('notify.condition.created'));
    },

    /** Throws on failure: the condition dialog shows the message and keeps the form. */
    async updateDefinition(id: string, dto: Partial<ConditionDefinitionDto>) {
      const { data } = await api.put(`admin/conditions/${id}`, dto);
      const idx = this.definitions.findIndex((d) => d.id === id);
      if (idx !== -1) this.definitions[idx] = data as ConditionDefinitionDto;
      notify.doneNotify(t('notify.condition.updated'));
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
