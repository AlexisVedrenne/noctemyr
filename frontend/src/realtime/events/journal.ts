import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import type { ServerEvents } from './serverEvents';

/** Journal entries. */
export interface JournalHandlers {
  onJournalEntryCreated?: (campaignId: string, entry: JournalEntryDto, originClientId: string) => void;
  onJournalEntryUpdated?: (campaignId: string, entry: JournalEntryDto, originClientId: string) => void;
  onJournalEntryDeleted?: (campaignId: string, entryId: string, originClientId: string) => void;
}

export const journalEvents: ServerEvents<JournalHandlers> = {
  JournalEntryCreated: true,
  JournalEntryUpdated: true,
  JournalEntryDeleted: true,
};
