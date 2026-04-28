import { defineStore, acceptHMRUpdate } from 'pinia';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';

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
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? `Erreur ${error.response?.status}`);
        }
      }
    },

    async createDefinition(dto: Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt'>) {
      try {
        const { data } = await api.post('admin/conditions', dto);
        this.definitions.push(data as ConditionDefinitionDto);
        notify.doneNotify('Condition créée');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur');
        }
      }
    },

    async updateDefinition(id: string, dto: Partial<ConditionDefinitionDto>) {
      try {
        const { data } = await api.put(`admin/conditions/${id}`, dto);
        const idx = this.definitions.findIndex((d) => d.id === id);
        if (idx !== -1) this.definitions[idx] = data as ConditionDefinitionDto;
        notify.doneNotify('Condition mise à jour');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur');
        }
      }
    },

    async deleteDefinition(id: string) {
      try {
        await api.delete(`admin/conditions/${id}`);
        this.definitions = this.definitions.filter((d) => d.id !== id);
        notify.doneNotify('Condition supprimée');
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur');
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(ConditionStore, import.meta.hot));
}
