import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { ServerEvents } from './serverEvents';

/** Map pins. */
export interface MapPinHandlers {
  onMapPinCreated?: (stageId: string, pin: MapPinDto, originClientId: string) => void;
  onMapPinUpdated?: (stageId: string, pin: MapPinDto, originClientId: string) => void;
  onMapPinDeleted?: (stageId: string, pinId: string, originClientId: string) => void;
  onMapPinVisibilityChanged?: (stageId: string, pinId: string, isVisible: boolean, originClientId: string) => void;
}

export const mapPinEvents: ServerEvents<MapPinHandlers> = {
  MapPinCreated: true,
  MapPinUpdated: true,
  MapPinDeleted: true,
  MapPinVisibilityChanged: true,
};
