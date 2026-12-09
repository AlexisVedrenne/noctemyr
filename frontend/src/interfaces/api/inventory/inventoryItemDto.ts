export interface InventoryItemDto {
  id: string;
  characterId: string;
  /** Null = the character's inventory; set = this token's own. */
  tokenId?: string | null;
  name: string;
  description?: string | null;
  quantity: number;
  imageMediaFileId?: string | null;
  sourcePinId?: string | null;
  sourcePinType?: string | null;
  createdAt: string;
}

export interface CreateInventoryItemDto {
  name: string;
  description?: string;
  quantity: number;
  imageMediaFileId?: string;
  sourcePinId?: string;
}

export interface GiveInventoryItemDto {
  targetCharacterId: string;
  /** The token clicked: the server uses its own inventory when it has one. */
  targetTokenId?: string;
  /** How many of the stack (all when absent). */
  quantity?: number;
}
