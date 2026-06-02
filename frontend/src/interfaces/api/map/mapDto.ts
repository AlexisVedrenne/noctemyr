// src/interfaces/api/map.ts
import { z } from 'zod';
import { MapStageDtoSchema } from './mapStageDto';

export const MapDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  description: z.string(),
  gridSize: z.number(),
  showGrid: z.boolean().optional().default(true),
  stages: z.array(z.lazy(() => MapStageDtoSchema)),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type MapDto = z.infer<typeof MapDtoSchema>;
