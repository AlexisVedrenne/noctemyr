import { z } from 'zod';

export const CharacterVisionConfigDtoSchema = z.object({
  id: z.string(),
  visionEnabled: z.boolean(),
  visionRangeMeters: z.number(),
  visionAngleDeg: z.number(),
  visionMode: z.string(),
});

export const MapStageExplorationConfigDtoSchema = z.object({
  id: z.string(),
  fogEnabled: z.boolean(),
  fogExplorationEnabled: z.boolean(),
  fogUnexploredOpacity: z.number(),
  fogExploredOpacity: z.number(),
  fogColorHex: z.string(),
  fogResolution: z.number(),
  updatedAt: z.string(),
  createdAt: z.string(),
});

export const StageExplorationDtoSchema = z.object({
  id: z.string(),
  characterId: z.string(),
  mapStageId: z.string(),
  cols: z.number(),
  rows: z.number(),
  // byte[] serialized as base64 in JSON
  data: z.string(),
  updatedAt: z.string(),
  createdAt: z.string(),
  character: CharacterVisionConfigDtoSchema.optional(),
  mapStage: MapStageExplorationConfigDtoSchema.optional(),
});

export type StageExplorationDto = z.infer<typeof StageExplorationDtoSchema>;

