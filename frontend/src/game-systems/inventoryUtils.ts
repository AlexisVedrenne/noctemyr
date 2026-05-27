import type { InventoryItemDto } from 'src/interfaces/api/inventory/inventoryItemDto';
import type { MapPinDto, MapPinType } from 'src/interfaces/api/map/mapPinDto';

export function itemToMapPin(item: InventoryItemDto): MapPinDto {
  const type = (item.sourcePinType as MapPinType | undefined) ?? (item.imageMediaFileId ? 'Image' : 'Text');
  return {
    id: item.sourcePinId ?? '',
    mapStageId: '',
    posX: 0,
    posY: 0,
    type,
    title: item.name,
    ...(item.description ? { content: item.description } : {}),
    ...(item.imageMediaFileId ? { mediaFileId: item.imageMediaFileId } : {}),
    isVisibleToPlayers: true,
    isClickable: false,
    isPickupable: false,
    isPickedUp: false,
    triggerOnApproach: false,
    triggerRadius: 0,
    createdAt: item.createdAt,
    updatedAt: item.createdAt,
  };
}
