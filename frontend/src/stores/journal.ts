import { defineStore, acceptHMRUpdate } from 'pinia';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

const baseUrl = 'journal';

export const JournalStore = defineStore('journal', {
  state: () => ({
    entries: [] as JournalEntryDto[],
    loading: false,
    /** Campaign whose entries are in `entries` (set once loaded). */
    loadedCampaignId: null as string | null,
  }),

  getters: {
    getEntries: (state) => state.entries,
  },

  actions: {
    async fetchByCampaign(campaignId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/campaign/${campaignId}`);
        this.entries = data as JournalEntryDto[];
        this.loadedCampaignId = campaignId;
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    /** Creates an entry; a refusal or a failure is thrown (the dialog shows it, the text is kept). */
    async createEntry(payload: { title: string; content: string; sessionDate?: string | null; campaignId: string; isPublic?: boolean }) {
      const { data } = await api.post(`${baseUrl}`, payload);
      if (data?.dto) this.addEntry(data.dto as JournalEntryDto);
      return data?.dto as JournalEntryDto;
    },

    /** Saves an entry; a refusal or a failure is thrown (the caller shows it). */
    async updateEntry(payload: { id: string; title: string; content: string; sessionDate?: string | null; isPublic?: boolean }) {
      const { data } = await api.put(`${baseUrl}`, payload);
      if (data?.dto) this.replaceEntry(data.dto as JournalEntryDto);
      return data?.dto as JournalEntryDto;
    },

    async deleteEntry(id: string) {
      try {
        await api.delete(`${baseUrl}/${id}`);
        this.removeEntry(id);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    addEntry(entry: JournalEntryDto) {
      if (!this.entries.find((e) => e.id === entry.id)) {
        this.entries.unshift(entry);
      }
    },

    // Upsert: players only receive an entry once it becomes public, so an update can be the first time they see it.
    replaceEntry(entry: JournalEntryDto) {
      const idx = this.entries.findIndex((e) => e.id === entry.id);
      if (idx !== -1) this.entries[idx] = entry;
      else this.addEntry(entry);
    },

    removeEntry(id: string) {
      this.entries = this.entries.filter((e) => e.id !== id);
    },

    clear() {
      this.entries = [];
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;
    if (response?.message) { notify.errorNotify(response.message); return; }
    notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  } else {
    notify.errorNotify(t('errors.unknown'));
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(JournalStore, import.meta.hot));
}
