import { defineStore, acceptHMRUpdate } from 'pinia';
import type { MapPinDto, CreateMapPinDto, UpdateMapPinDto } from 'src/interfaces/api/map/mapPinDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

interface TriggerLogEntry {
  count: number;
  lastAt: string;
}

export const MapPinStore = defineStore('mapPin', {
  state: () => ({
    pinsByStage: {} as Record<string, MapPinDto[]>,
    triggerLogs: {} as Record<string, TriggerLogEntry>,
  }),

  getters: {
    getPinsByStage: (state) => (stageId: string | null | undefined) =>
      stageId ? state.pinsByStage[stageId] || [] : [],
    getVisiblePins: (state) => (stageId: string | null | undefined, isMJ: boolean) => {
      const pins = stageId ? state.pinsByStage[stageId] || [] : [];
      return isMJ ? pins : pins.filter((p) => p.isVisibleToPlayers);
    },
  },

  actions: {
    setPins(stageId: string, pins: MapPinDto[]) {
      this.pinsByStage[stageId] = pins;
    },
    addPin(stageId: string, pin: MapPinDto) {
      if (!this.pinsByStage[stageId]) this.pinsByStage[stageId] = [];
      if (this.pinsByStage[stageId].some((p) => p.id === pin.id)) return;
      this.pinsByStage[stageId].push(pin);
    },
    // Upsert: players only receive a hidden pin once it is revealed, so an update can be the first time they see it.
    updatePin(stageId: string, pin: MapPinDto) {
      const arr = this.pinsByStage[stageId] || [];
      const idx = arr.findIndex((p) => p.id === pin.id);
      if (idx !== -1) arr[idx] = pin;
      else this.addPin(stageId, pin);
    },
    removePin(stageId: string, pinId: string) {
      const arr = this.pinsByStage[stageId] || [];
      this.pinsByStage[stageId] = arr.filter((p) => p.id !== pinId);
    },
    updatePinVisibility(stageId: string, pinId: string, isVisible: boolean) {
      const arr = this.pinsByStage[stageId] || [];
      const pin = arr.find((p) => p.id === pinId);
      if (pin) pin.isVisibleToPlayers = isVisible;
    },
    clearStage(stageId: string) {
      this.pinsByStage[stageId] = [];
    },
    getTriggerCount(pinId: string): number {
      return this.triggerLogs[pinId]?.count ?? 0;
    },
    incrementTriggerLog(pinId: string) {
      const existing = this.triggerLogs[pinId];
      if (existing) {
        existing.count++;
        existing.lastAt = new Date().toISOString();
      } else {
        this.triggerLogs[pinId] = { count: 1, lastAt: new Date().toISOString() };
      }
    },
    shouldTrigger(pin: MapPinDto): boolean {
      if (!pin.triggerOnApproach) return false;
      if (pin.triggerMaxCount == null) return true;
      return this.getTriggerCount(pin.id) < pin.triggerMaxCount;
    },

    /**
     * Every pin of the campaign (GM, Pins panel), stored level by level; `stageIds` = every level
     * of the campaign, so a level whose last pin was deleted elsewhere is emptied too.
     */
    async fetchByCampaign(campaignId: string, stageIds: string[]) {
      try {
        const { data } = await api.get<MapPinDto[]>(`mappin/campaign/${campaignId}`);
        const byStage = new Map<string, MapPinDto[]>(stageIds.map((id) => [id, []]));
        for (const pin of data) {
          if (!byStage.has(pin.mapStageId)) byStage.set(pin.mapStageId, []);
          byStage.get(pin.mapStageId)!.push(pin);
        }
        for (const [id, pins] of byStage) this.setPins(id, pins);
      } catch (error: unknown) {
        handleError(error);
      }
    },

    async fetchByStage(stageId: string) {
      try {
        const { data } = await api.get(`mappin/stage/${stageId}`);
        this.setPins(stageId, data as MapPinDto[]);
      } catch (error: unknown) {
        handleError(error);
      }
    },

    async createPin(dto: CreateMapPinDto): Promise<MapPinDto | undefined> {
      try {
        const { data } = await api.post('mappin', dto);
        const pin = data as MapPinDto;
        this.addPin(pin.mapStageId, pin);
        notify.doneNotify(t('notify.pin.created'));
        return pin;
      } catch (error: unknown) {
        handleError(error);
        return undefined;
      }
    },

    async updatePinApi(id: string, stageId: string, dto: UpdateMapPinDto): Promise<MapPinDto | undefined> {
      try {
        const { data } = await api.put(`mappin/${id}`, dto);
        const pin = data as MapPinDto;
        this.updatePin(stageId, pin);
        notify.doneNotify(t('notify.pin.updated'));
        return pin;
      } catch (error: unknown) {
        handleError(error);
        return undefined;
      }
    },

    async movePinPosition(id: string, stageId: string, newX: number, newY: number) {
      const pin = this.pinsByStage[stageId]?.find((p) => p.id === id);
      if (!pin) return;
      const oldX = pin.posX;
      const oldY = pin.posY;
      pin.posX = newX;
      pin.posY = newY;
      try {
        const dto: UpdateMapPinDto = {
          posX: newX,
          posY: newY,
          type: pin.type,
          title: pin.title,
          content: pin.content,
          mediaFileId: pin.mediaFileId,
          isVisibleToPlayers: pin.isVisibleToPlayers,
          isClickable: pin.isClickable,
          isPickupable: pin.isPickupable,
          triggerOnApproach: pin.triggerOnApproach,
          triggerMaxCount: pin.triggerMaxCount,
          triggerRadius: pin.triggerRadius,
          folder: pin.folder,
        };
        const { data } = await api.put(`mappin/${id}`, dto);
        this.updatePin(stageId, data as MapPinDto);
      } catch (error: unknown) {
        pin.posX = oldX;
        pin.posY = oldY;
        handleError(error);
      }
    },

    async deletePin(id: string, stageId: string) {
      try {
        await api.delete(`mappin/${id}`);
        this.removePin(stageId, id);
        notify.doneNotify(t('notify.pin.deleted'));
      } catch (error: unknown) {
        handleError(error);
      }
    },

    async setVisibility(id: string, stageId: string, isVisible: boolean) {
      try {
        await api.put(`mappin/${id}/visibility`, { isVisible });
        this.updatePinVisibility(stageId, id, isVisible);
      } catch (error: unknown) {
        handleError(error);
      }
    },

    /** Hidden pins the player just found (approach of their token, or click): kept by the server until then. */
    async revealPins(stageId: string, found: { tokenId: string } | { x: number; y: number }): Promise<MapPinDto[]> {
      try {
        const { data } = await api.post<MapPinDto[]>(`mappin/stage/${stageId}/reveal`, found);
        return data;
      } catch {
        // Nothing the player asked for: no message.
        return [];
      }
    },

    async logTrigger(id: string) {
      try {
        this.incrementTriggerLog(id);
        await api.post(`mappin/${id}/trigger`);
      } catch (error: unknown) {
        handleError(error);
      }
    },
  },
});

function handleError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;
    if (response?.message) { notify.errorNotify(response.message); return; }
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

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(MapPinStore, import.meta.hot));
}
