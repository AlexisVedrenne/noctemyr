// src/interfaces/api/mapStage.ts
import { z } from 'zod';
import { TokenDtoSchema } from './tokenDto';
import { StagePortalDtoSchema } from './stagePortalDto';

export const MapStageDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string().nullable(),
  width: z.number(),
  height: z.number(),
  level: z.number(),
  mediaFileId: z.string().nullable().optional(),
  // Lumière globale de la scène
  globalLightEnabled: z.boolean().optional(),
  globalLightIntensity: z.number().optional(),
  globalLightColor: z.string().optional(),
  globalLightAngle: z.number().optional(),
  // Ambiance visuelle/sonore
  ambientColor: z.string().optional(),
  ambientBrightness: z.number().optional(),
  ambientSaturation: z.number().optional(),
  ambientVolume: z.number().optional(),
  // Brouillard de guerre (Fog of War)
  fogEnabled: z.boolean().optional(),
  fogExplorationEnabled: z.boolean().optional(),
  fogUnexploredOpacity: z.number().optional(), // 0..1
  fogExploredOpacity: z.number().optional(), // 0..1
  fogColorHex: z.string().optional(),
  fogResolution: z.number().optional(),
  ambientAudioFileId: z.string().nullable().optional(),
  ambientAudioYoutubeUrl: z.string().nullable().optional(),
  ambientAudioLoop: z.boolean().optional(),
  // Météo
  weatherType: z.string().optional(),
  weatherIntensity: z.number().optional(),
  weatherSoundEnabled: z.boolean().optional(),
  weatherSoundVolume: z.number().optional(),
  weatherWindAngle: z.number().nullish(),
  cloudDensity: z.number().optional(),
  cloudSpeed: z.number().optional(),
  spawnPointX: z.number().optional(),
  spawnPointY: z.number().optional(),
  // Cycle jour/nuit
  dayNightEnabled: z.boolean().optional(),
  timeOfDay: z.number().optional(),
  dayNightSpeed: z.number().optional(),
  dayNightAffectsVision: z.boolean().optional(),
  nightVisionMultiplier: z.number().optional(),
  portals: z.array(StagePortalDtoSchema).optional(),
  tokens: z.array(z.lazy(() => TokenDtoSchema)).nullable(),
  isActive: z.boolean().optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type MapStageDto = z.infer<typeof MapStageDtoSchema>;
