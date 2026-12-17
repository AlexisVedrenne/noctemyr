/** A note on a character in a campaign (sheet "Notes" tab). */
export interface CharacterNoteDto {
  id: string;
  characterId: string;
  campaignId: string;
  authorId: string;
  authorPseudo: string;
  title: string;
  /** Rich text (HTML): always shown through renderJournalContent (sanitized). */
  content: string;
  /** false = private (its author and the GMs), true = every member of the campaign. */
  isShared: boolean;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveCharacterNoteDto {
  title: string;
  content: string;
  isShared: boolean;
  isPinned: boolean;
}
