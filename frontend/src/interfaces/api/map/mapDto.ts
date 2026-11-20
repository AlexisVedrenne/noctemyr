// src/interfaces/api/map.ts
import { z } from 'zod';
import { MapStageDtoSchema } from './mapStageDto';
import { CampaignLightDtoSchema } from '../world/campaignLightDto';

export const MapDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string().nullable(),
  description: z.string().nullable(),
  gridSize: z.number(),
  showGrid: z.boolean().optional().default(true),
  stages: z.array(z.lazy(() => MapStageDtoSchema)).nullable(),
  campaign: CampaignLightDtoSchema.nullable().optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type MapDto = z.infer<typeof MapDtoSchema>;
