import type { WallDto } from 'src/interfaces/api/map/wallDto';
import type { RoofDto } from 'src/interfaces/api/map/roofDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { ServerEvents } from './serverEvents';

/** Walls, roofs and lights drawn on a level. */
export interface MapObjectHandlers {
  onWallCreated?: (stageId: string, wall: WallDto, originClientId: string) => void;
  onWallUpdated?: (stageId: string, wall: WallDto, originClientId: string) => void;
  onWallDeleted?: (stageId: string, wallId: string, originClientId: string) => void;
  onRoofCreated?: (stageId: string, roof: RoofDto, originClientId: string) => void;
  onRoofUpdated?: (stageId: string, roof: RoofDto, originClientId: string) => void;
  onRoofDeleted?: (stageId: string, roofId: string, originClientId: string) => void;
  onLightCreated?: (stageId: string, light: LightSourceDto, originClientId: string) => void;
  onLightUpdated?: (stageId: string, light: LightSourceDto, originClientId: string) => void;
  onLightDeleted?: (stageId: string, lightId: string, originClientId: string) => void;
}

export const mapObjectEvents: ServerEvents<MapObjectHandlers> = {
  WallCreated: true,
  WallUpdated: true,
  WallDeleted: true,
  RoofCreated: true,
  RoofUpdated: true,
  RoofDeleted: true,
  LightCreated: true,
  LightUpdated: true,
  LightDeleted: true,
};
