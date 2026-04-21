import { defineStore, acceptHMRUpdate } from 'pinia';
import type { MjNoteDto } from 'src/interfaces/api/map/mjNoteDto';
import { api } from 'src/boot/axios';
import axios from 'axios';
import notify from 'src/plugin/notify';

const baseUrl = 'mj-note';

export const MjNoteStore = defineStore('mjNote', {
  state: () => ({
    notesByStage: {} as Record<string, MjNoteDto | null>,
  }),

  actions: {
    async fetch(stageId: string) {
      try {
        const { data, status } = await api.get(`${baseUrl}/stage/${stageId}`);
        this.notesByStage[stageId] = status === 204 ? null : (data as MjNoteDto);
      } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          this.notesByStage[stageId] = null;
        } else {
          handleApiError(error);
        }
      }
    },

    async upsert(stageId: string, content: string) {
      try {
        const { data } = await api.put(`${baseUrl}`, { mapStageId: stageId, content });
        this.notesByStage[stageId] = data as MjNoteDto;
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    getNote(stageId: string): string {
      return this.notesByStage[stageId]?.content ?? '';
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    notify.errorNotify(error.response?.data?.message ?? `Erreur ${error.response?.status || ''}`);
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(MjNoteStore, import.meta.hot));
}
