export type MapPinType = 'Text' | 'Image' | 'PDF';

export interface MapPinDto {
  id: string;
  mapStageId: string;
  posX: number;
  posY: number;
  type: MapPinType;
  title?: string;
  content?: string;
  mediaFileId?: string;
  isVisibleToPlayers: boolean;
  isClickable: boolean;
  triggerOnApproach: boolean;
  triggerMaxCount?: number;
  triggerRadius: number;
  folder?: string;
  isPickupable: boolean;
  isPickedUp: boolean;
  pickedUpByCharacterName?: string;
  authorPseudo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMapPinDto {
  mapStageId: string;
  posX: number;
  posY: number;
  type: MapPinType;
  title?: string | undefined;
  content?: string | undefined;
  mediaFileId?: string | undefined;
  isVisibleToPlayers: boolean;
  isClickable: boolean;
  triggerOnApproach: boolean;
  triggerMaxCount?: number | undefined;
  triggerRadius: number;
  folder?: string | undefined;
  isPickupable: boolean;
}

export interface UpdateMapPinDto {
  posX: number;
  posY: number;
  type: MapPinType;
  title?: string | undefined;
  content?: string | undefined;
  mediaFileId?: string | undefined;
  isVisibleToPlayers: boolean;
  isClickable: boolean;
  triggerOnApproach: boolean;
  triggerMaxCount?: number | undefined;
  triggerRadius: number;
  folder?: string | undefined;
  isPickupable: boolean;
}
