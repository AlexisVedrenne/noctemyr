import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import type { CharacterNoteDto, SaveCharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';

export const noteKey = (characterId: string, campaignId: string) => `${characterId}|${campaignId}`;

/** Pinned first, then the most recently changed. */
function sortNotes(list: CharacterNoteDto[]): CharacterNoteDto[] {
  return [...list].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Notes of a character in a campaign (sheet "Notes" tab). The server only sends what the reader may
 * see: private notes to their author and the GMs. Writing actions throw (the dialog shows the error).
 */
export const CharacterNoteStore = defineStore('characterNote', () => {
  const byKey = ref<Record<string, CharacterNoteDto[]>>({});

  async function fetch(characterId: string, campaignId: string): Promise<void> {
    const { data } = await api.get<CharacterNoteDto[]>(`character/${characterId}/notes`, { params: { campaignId } });
    byKey.value[noteKey(characterId, campaignId)] = sortNotes(data);
  }

  /** Adds or replaces a note in a list already loaded (a list never opened stays unloaded). */
  function upsert(note: CharacterNoteDto): void {
    const key = noteKey(note.characterId, note.campaignId);
    const list = byKey.value[key];
    if (!list) return;
    byKey.value[key] = sortNotes([...list.filter((n) => n.id !== note.id), note]);
  }

  function drop(characterId: string, campaignId: string, noteId: string): void {
    const key = noteKey(characterId, campaignId);
    const list = byKey.value[key];
    if (list) byKey.value[key] = list.filter((n) => n.id !== noteId);
  }

  async function create(characterId: string, campaignId: string, payload: SaveCharacterNoteDto): Promise<CharacterNoteDto> {
    const { data } = await api.post<{ note: CharacterNoteDto }>(`character/${characterId}/notes`, payload, { params: { campaignId } });
    upsert(data.note);
    return data.note;
  }

  async function update(note: CharacterNoteDto, payload: SaveCharacterNoteDto): Promise<CharacterNoteDto> {
    const { data } = await api.put<{ note: CharacterNoteDto }>(`character/notes/${note.id}`, payload);
    upsert(data.note);
    return data.note;
  }

  async function remove(note: CharacterNoteDto): Promise<void> {
    await api.delete(`character/notes/${note.id}`);
    drop(note.characterId, note.campaignId, note.id);
  }

  return { byKey, fetch, upsert, drop, create, update, remove };
});
