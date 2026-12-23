import { realtime } from 'src/boot/realtime';
import clientId from 'src/plugin/clientId';
import { CharacterNoteStore } from 'src/stores/characterNote';
import type { CharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';

/** Character notes written elsewhere (the server sends a private note to its author and the GMs only). */
export function useRealtimeNotes(getCampaignId: () => string | null) {
  const store = CharacterNoteStore();
  realtime.setHandlers({
    onCharacterNoteSaved: (campaignId: string, note: CharacterNoteDto, originClientId: string) => {
      if (originClientId === clientId || getCampaignId() !== campaignId) return;
      store.upsert(note);
    },
    onCharacterNoteDeleted: (campaignId: string, characterId: string, noteId: string, originClientId: string) => {
      if (originClientId === clientId || getCampaignId() !== campaignId) return;
      store.drop(characterId, campaignId, noteId);
    },
  });
}
