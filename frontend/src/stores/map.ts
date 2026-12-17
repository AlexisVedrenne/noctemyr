import { defineStore, acceptHMRUpdate } from 'pinia';
import type { MapDto } from 'src/interfaces/api/map/mapDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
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
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    /**
     * Loads the campaign's maps. The view stays on the map / level being looked at while it still
     * exists (saving a level must not move the GM elsewhere). Otherwise, or with `followActive`
     * (a player coming back), it goes to the players' level, else to the first map.
     * `preferStageId` (a player's own level, see `token/campaign/{id}/my-stage`) wins when it exists.
     */
    async fetchAll(campaignId: string, options: { followActive?: boolean; preferStageId?: string | null } = {}) {
      try {
        const { data } = await api.get(`${baseUrl}/${campaignId}/all`);
        this.maps = data;
        let active: { mapId: string; level: number; id: string } | null = null;
        for (const m of this.maps) {
          const stage = m.stages?.find((s) => s.isActive);
          if (stage) {
            active = { mapId: m.id, level: stage.level ?? 0, id: stage.id };
            break;
          }
        }
        // Null when the players' level was deleted (no stale id).
        this.activatedStageId = active?.id ?? null;
        const viewStillExists = this.maps.some(
          (m) => m.id === this.currentMapId && m.stages?.some((s) => (s.level ?? 0) === this.currentStageLevel),
        );
        const preferred = options.preferStageId
          ? this.maps
            .map((m) => ({ m, s: m.stages?.find((st) => st.id === options.preferStageId) }))
            .find((x) => x.s)
          : undefined;
        if (preferred?.s) {
          this.currentMapId = preferred.m.id;
          this.currentStageLevel = preferred.s.level ?? 0;
        } else if (active && (options.followActive || !viewStillExists)) {
          this.currentMapId = active.mapId;
          this.currentStageLevel = active.level;
        } else if (!viewStillExists) {
          this.currentMapId = this.maps[0]?.id ?? null;
          const firstStage = this.sortedStages[0];
          this.currentStageLevel = firstStage ? (firstStage.level ?? 0) : 0;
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
          notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
        } else if (error instanceof Error) {
          notify.errorNotify(error.message);
        } else {
          notify.errorNotify(t('errors.unknown'));
        }
      }
    },
    /** Creates a map (with its level 0) and returns its id. Throws on failure (the form shows why). */
    async createMap(mapDto: MapDto, campaignId: string): Promise<string> {
      const { data } = await api.post(`${baseUrl}`, mapDto);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message);
      return data.id as string;
    },
    async updateCampign(mapDto: MapDto, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, mapDto);
        await this.fetchAll(campaignId);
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
    async updateMap(mapDto: Partial<MapDto>, campaignId: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, mapDto);
        await this.fetchAll(campaignId);
        notify.doneNotify(data.message ?? t('notify.map.sceneUpdated'));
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
    /** Throws on failure. */
    async deleteMap(id: string, campaignId: string) {
      const { data } = await api.delete(`${baseUrl}/${id}`);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message);
    },
    /** Throws on failure (the form shows why). */
    async CreateMapStage(mapStage: MapStageDto, idMap: string, campaignId: string) {
      const { data } = await api.post(`${baseUrl}/stage/${idMap}`, mapStage);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message);
    },
    /** Throws on failure (callers without a form show a toast). */
    async saveStageConfig(stage: Partial<MapStageDto>, campaignId: string) {
      const { data } = await api.put(`${baseUrl}/stage/save/config`, stage);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message ?? t('notify.map.stageUpdated'));
    },
    /** Throws on failure. */
    async deleteStage(id: string, campaignId: string) {
      const { data } = await api.delete(`${baseUrl}/stage/${id}`);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message ?? t('notify.map.stageDeleted'));
    },
    async resetExploration(stageId: string) {
      try {
        await api.delete(`exploration-history/stage/${stageId}`);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          notify.errorNotify(error.response?.data?.message ?? t('notify.map.fogResetError'));
        }
      }
    },
    /** Forgets the previous campaign's maps (opening another game must not show them). */
    reset() {
      this.maps = [];
      this.currentMapId = null;
      this.currentStageLevel = 0;
      this.activatedStageId = null;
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
          notify.errorNotify(error.response?.data?.message ?? t('notify.map.activateSceneError'));
        }
      }
    },
    /** Throws on failure (the form shows why). */
    async saveConfig(mapDto: MapDto, campaignId: string) {
      const { data } = await api.put(`${baseUrl}/save/config`, mapDto);
      await this.fetchAll(campaignId);
      notify.doneNotify(data.message ?? t('notify.map.sceneConfigSaved'));
    },
    patchStageTimeOfDay(stageId: string, timeOfDay: number) {
      for (const m of this.maps) {
        const stage = m.stages?.find((s) => s.id === stageId);
        if (stage) { stage.timeOfDay = timeOfDay; return; }
      }
    },
    patchStageWeather(
      stageId: string, weatherType: string, weatherIntensity: number, weatherWindAngle?: number | null,
      clouds?: { density: number; speed: number },
    ) {
      for (const m of this.maps) {
        const stage = m.stages?.find((s) => s.id === stageId);
        if (stage) {
          stage.weatherType = weatherType;
          stage.weatherIntensity = weatherIntensity;
          if (weatherWindAngle !== undefined) stage.weatherWindAngle = weatherWindAngle;
          if (clouds) {
            stage.cloudDensity = clouds.density;
            stage.cloudSpeed = clouds.speed;
          }
          return;
        }
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(MapStore, import.meta.hot));
}
