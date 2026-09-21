import { realtime } from 'src/boot/realtime';
import { JournalStore } from 'src/stores/journal';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

export function useRealtimeJournal(getCampaignId: () => string | null, getIsMJ: () => boolean) {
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
      if (!getIsMJ() && !entry.isPublic) return;
      journalStore.addEntry(entry);
    },
    onJournalEntryUpdated: (campaignId: string, entry: JournalEntryDto, originClientId: string) => {
      if (originClientId === clientId) return;
      if (getCampaignId() !== campaignId) return;
      const existing = journalStore.entries.find((e) => e.id === entry.id);
      if (!getIsMJ()) {
        if (!entry.isPublic) {
          // Entrée devenue privée → retirer du store joueur
          journalStore.removeEntry(entry.id);
          return;
        }
        if (!existing) {
          // Entrée devenue publique → l'ajouter au store joueur
          journalStore.addEntry(entry);
          return;
        }
      } else if (entry.isPublic && existing && !existing.isPublic) {
        notify.infoNotify(t('notify.journal.nowPublic', { title: entry.title }));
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
