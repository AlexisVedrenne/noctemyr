import { z } from 'zod';

const ExplorationPointSchema = z.object({ x: z.number(), y: z.number() });

export const ExplorationCircleDtoSchema = z.object({
  id: z.string().uuid().optional(),
  explorationHistoryId: z.string().uuid().optional(),
  centerX: z.number(),
  centerY: z.number(),
  radius: z.number(),
  startRadians: z.number(),
  endRadians: z.number(),
  orderIndex: z.number(),
  createdAt: z.string(),
  polygonPoints: z.array(ExplorationPointSchema).optional(),
});

export const ExplorationHistoryDtoSchema = z.object({
  id: z.string().uuid().optional(),
  characterId: z.string().uuid(),
  mapStageId: z.string().uuid(),
  explorationCircles: z.array(ExplorationCircleDtoSchema).optional(),
  updatedAt: z.string(),
  createdAt: z.string(),
});

export type ExplorationCircleDto = z.infer<typeof ExplorationCircleDtoSchema>;
export type ExplorationHistoryDto = z.infer<typeof ExplorationHistoryDtoSchema>;
