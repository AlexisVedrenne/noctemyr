import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';
import type { QuickActionDto } from 'src/interfaces/api/character/quickActionDto';
import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { ServerEvents } from './serverEvents';

/** Characters, their notes and their inventory. */
export interface CharacterHandlers {
  onCharacterCreated?: (
    campaignId: string,
    character: CharacterDto,
    originClientId: string,
  ) => void;
  onCharacterUpdated?: (
    campaignId: string,
    character: CharacterDto,
    originClientId: string,
  ) => void;
  onCharacterDeleted?: (campaignId: string, characterId: string, originClientId: string) => void;
  onCharacterNoteSaved?: (campaignId: string, note: CharacterNoteDto, originClientId: string) => void;
  onCharacterNoteDeleted?: (campaignId: string, characterId: string, noteId: string, originClientId: string) => void;
  onQuickActionsChanged?: (campaignId: string, characterId: string, actions: QuickActionDto[], originClientId: string) => void;
  onInventoryItemAdded?: (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => void;
  onInventoryItemUpdated?: (campaignId: string, characterId: string, item: InventoryItemDto, originClientId: string) => void;
  onInventoryItemRemoved?: (campaignId: string, characterId: string, itemId: string, originClientId: string) => void;
  onInventoryItemGiven?: (campaignId: string, fromCharacterId: string, toCharacterId: string, item: InventoryItemDto, originClientId: string) => void;
}

export const characterEvents: ServerEvents<CharacterHandlers> = {
  CharacterCreated: true,
  CharacterUpdated: true,
  CharacterDeleted: true,
  CharacterNoteSaved: true,
  CharacterNoteDeleted: true,
  QuickActionsChanged: true,
  InventoryItemAdded: true,
  InventoryItemUpdated: true,
  InventoryItemRemoved: true,
  InventoryItemGiven: true,
};
