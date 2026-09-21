import { defineStore, acceptHMRUpdate } from 'pinia';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

export const TimelineStore = defineStore('timeline', {
  state: () => ({
    events: [] as TimelineEventDto[],
    loading: false,
  }),

  actions: {
    async fetchByWorld(worldId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`world/${worldId}/timeline`);
        this.events = data as TimelineEventDto[];
      } catch (error) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async createEvent(worldId: string, payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }) {
      try {
        const { data } = await api.post(`world/${worldId}/timeline`, payload);
        if (data?.dto) this.events.push(data.dto as TimelineEventDto);
        return data?.dto as TimelineEventDto;
      } catch (error) {
        handleApiError(error);
      }
    },

    async updateEvent(worldId: string, id: string, payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }) {
      try {
        const { data } = await api.put(`world/${worldId}/timeline/${id}`, payload);
        if (data?.dto) {
          const idx = this.events.findIndex((e) => e.id === id);
          if (idx !== -1) this.events[idx] = data.dto as TimelineEventDto;
        }
        return data?.dto as TimelineEventDto;
      } catch (error) {
        handleApiError(error);
      }
    },

    async deleteEvent(worldId: string, id: string) {
      try {
        await api.delete(`world/${worldId}/timeline/${id}`);
        this.events = this.events.filter((e) => e.id !== id);
      } catch (error) {
        handleApiError(error);
      }
    },

    clear() {
      this.events = [];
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
  import.meta.hot.accept(acceptHMRUpdate(TimelineStore, import.meta.hot));
}
