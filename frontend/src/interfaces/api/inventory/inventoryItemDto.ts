export interface InventoryItemDto {
  id: string;
  characterId: string;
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
}
