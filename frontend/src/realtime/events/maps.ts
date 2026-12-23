import type { MapDto } from 'src/interfaces/api/map/mapDto';
import type { MapStageDto } from 'src/interfaces/api/map/mapStageDto';
import type { ServerEvents } from './serverEvents';

/** Maps, their levels, and the fog and time of day of a level. */
export interface MapHandlers {
  onMapCreated?: (campaignId: string, map: MapDto, originClientId: string) => void;
  onMapUpdated?: (campaignId: string, map: MapDto, originClientId: string) => void;
  onMapDeleted?: (campaignId: string, mapId: string, originClientId: string) => void;
  onStageCreated?: (campaignId: string, mapId: string, stage: MapStageDto, originClientId: string) => void;
  onStageUpdated?: (stageId: string, stage: MapStageDto, originClientId: string) => void;
  onStageDeleted?: (campaignId: string, mapId: string, stageId: string, originClientId: string) => void;
  onStageActivated?: (campaignId: string, stage: MapStageDto, originClientId: string) => void;
  onFogReset?: (stageId: string) => void;
  onTimeOfDayChanged?: (stageId: string, timeOfDay: number, originClientId: string) => void;
}

export const mapEvents: ServerEvents<MapHandlers> = {
  MapCreated: true,
  MapUpdated: true,
  MapDeleted: true,
  StageCreated: true,
  StageUpdated: true,
  StageDeleted: true,
  StageActivated: true,
  FogReset: true,
  TimeOfDayChanged: true,
};
