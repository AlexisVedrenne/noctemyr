import { defineStore, acceptHMRUpdate } from 'pinia';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import notify from 'src/plugin/notify';
import { api } from 'src/boot/axios';
import { mediaUrl } from 'src/utils/mediaUrl';
import axios from 'axios';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';

const baseUrl = 'map';

export const MapStore = defineStore('map', {
  state: () => ({
    maps: [] as MapDto[],
    currentMapId: null as string | null,
    currentStageLevel: 0,
    activatedStageId: null as string | null,
  }),

  getters: {
    getMaps: (state) => state.maps,
    currentMap(state): MapDto | null {
      return state.maps.find((m) => m.id === state.currentMapId) ?? null;
    },
    sortedStages(): MapStageDto[] {
      const m = this.currentMap as unknown as { stages?: MapStageDto[] } | null;
      const stages = m?.stages ?? [];
      return [...stages].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
    },
    currentStage(): MapStageDto | null {
      const stages = this.sortedStages;
      if (stages.length === 0) return null;
      return stages.find((s) => s.level === this.currentStageLevel) ?? stages[0]!;
    },
    gridSize(): number {
      const m = this.currentMap as unknown as { gridSize?: number } | null;
      return m?.gridSize ?? 64;
    },
    showGrid(): boolean {
      const m = this.currentMap as unknown as { showGrid?: boolean } | null;
      return m?.showGrid ?? true;
    },
    mapWidth(): number {
      return this.currentStage?.width ?? 0;
    },
    mapHeight(): number {
      return this.currentStage?.height ?? 0;
    },
    mapUrl(): string {
      const mf = this.currentStage?.mediaFileId ?? '';
      if (!mf) return '';
      return mediaUrl(mf);
    },
  },

  actions: {
    async fetch(id: string) {
      try {
        const { data } = await api.get(`${baseUrl}/${id}`);
        return data;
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async fetchAll(campaignId: string) {
      try {
        const { data } = await api.get(`${baseUrl}/${campaignId}/all`);
        this.maps = data;
        // Restore active stage persisted in DB
        let restoredFromActive = false;
        for (const m of this.maps) {
          const activeStage = m.stages?.find((s) => s.isActive);
          if (activeStage) {
            this.currentMapId = m.id;
            this.currentStageLevel = activeStage.level ?? 0;
            this.activatedStageId = activeStage.id;
            restoredFromActive = true;
            break;
          }
        }
        if (!restoredFromActive) {
          const exists = this.maps.find((m) => m.id === this.currentMapId);
          this.currentMapId = exists?.id ?? this.maps[0]?.id ?? null;
          const stageStillExists = this.sortedStages.some((s) => s.level === this.currentStageLevel);
          if (!stageStillExists) {
            const firstStage = this.sortedStages[0];
            this.currentStageLevel = firstStage ? (firstStage.level ?? 0) : 0;
          }
        }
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async createMap(mapDto: MapDto, campaignId: string) {
      try {
        const { data } = await api.post(`${baseUrl}`, mapDto);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message);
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async updateCampign(mapDto: MapDto, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, mapDto);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? 'Campagne mis é jour');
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
          notify.errorNotify('Erreur inconnue.');
        }
      }
    },
    async updateMap(mapDto: Partial<MapDto>, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, mapDto);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? 'Scéne mise é jour');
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
          notify.errorNotify('Erreur inconnue.');
        }
      }
    },
    async deleteMap(id: string, campaignId: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/${id}`);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message);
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async CreateMapStage(mapStage: MapStageDto, idMap: string, campaignId: string) {
      try {
        const { data } = await api.post(`${baseUrl}/stage/${idMap}`, mapStage);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message);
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async saveStageConfig(stage: Partial<MapStageDto>, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}/stage/save/config`, stage);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? 'Stage mis à jour');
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async deleteStage(id: string, campaignId: string) {
      try {
        const { data } = await api.delete(`${baseUrl}/stage/${id}`);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? 'Stage supprimé');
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
          notify.errorNotify(`Erreur ${error.response?.status || ''}`);
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify('Une erreur inconnue est survenue');
        }
      }
    },
    async resetExploration(stageId: string) {
      try {
        await api.delete(`exploration-history/stage/${stageId}`);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur lors du reset du fog.');
        }
      }
    },
    setCurrentMap(mapId: string) {
      this.currentMapId = mapId;
      const firstStage = this.sortedStages[0];
      this.currentStageLevel = firstStage ? (firstStage.level ?? 0) : 0;
    },
    async activateStageForAll(stageId: string) {
      try {
        this.activatedStageId = stageId;
        await api.post(`${baseUrl}/stage/${stageId}/activate`);
      } catch (error: unknown) {
        this.activatedStageId = null;
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? 'Erreur activation scène.');
        }
      }
    },
    async saveConfig(mapDto: MapDto, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}/save/config`, mapDto);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? 'Configuration de la scéne enregistrée');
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
          notify.errorNotify('Erreur inconnue.');
        }
      }
    },
    patchStageTimeOfDay(stageId: string, timeOfDay: number) {
      for (const m of this.maps) {
        const stage = m.stages?.find((s) => s.id === stageId);
        if (stage) { stage.timeOfDay = timeOfDay; return; }
      }
    },
    patchStageWeather(stageId: string, weatherType: string, weatherIntensity: number, weatherWindAngle?: number | null) {
      for (const m of this.maps) {
        const stage = m.stages?.find((s) => s.id === stageId);
        if (stage) {
          stage.weatherType = weatherType;
          stage.weatherIntensity = weatherIntensity;
          if (weatherWindAngle !== undefined) stage.weatherWindAngle = weatherWindAngle;
          return;
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(MapStore, import.meta.hot));
}
