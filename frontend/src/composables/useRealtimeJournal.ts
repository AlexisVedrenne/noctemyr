import { realtime } from 'src/boot/realtime';
import { JournalStore } from 'src/stores/journal';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import notify from 'src/plugin/notify';

export function useRealtimeJournal(getCampaignId: () => string | null) {
  const journalStore = JournalStore();

  const clientKey = 'noctaris-client-id';
  function getClientId(): string {
    let id = localStorage.getItem(clientKey);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(clientKey, id);
    }
    return id;
  }
  const clientId = getClientId();

  realtime.setHandlers({
    onJournalEntryCreated: (campaignId: string, entry: JournalEntryDto, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      journalStore.addEntry(entry);
    },
    onJournalEntryUpdated: (campaignId: string, entry: JournalEntryDto, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      const existing = journalStore.entries.find((e) => e.id === entry.id);
      if (entry.isPublic && existing && !existing.isPublic) {
        notify.infoNotify(`Journal : "${entry.title}" est maintenant visible par les joueurs.`);
      }
      journalStore.replaceEntry(entry);
    },
    onJournalEntryDeleted: (campaignId: string, entryId: string, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      journalStore.removeEntry(entryId);
    },
  });
}
