import { z } from 'zod';

const ExplorationPointSchema = z.object({ x: z.number(), y: z.number() });

export const ExplorationCircleDtoSchema = z.object({
  centerX: z.number(),
  centerY: z.number(),
  radius: z.number(),
  startRadians: z.number(),
  endRadians: z.number(),
  orderIndex: z.number(),
  polygonPoints: z.array(ExplorationPointSchema).nullable().optional(),
});

export const ExplorationHistoryDtoSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  characterId: z.string().uuid(),
  mapStageId: z.string().uuid(),
  explorationCircles: z.array(ExplorationCircleDtoSchema),
  updatedAt: z.string(),
  createdAt: z.string(),
});

export type ExplorationCircleDto = z.infer<typeof ExplorationCircleDtoSchema>;
export type ExplorationHistoryDto = z.infer<typeof ExplorationHistoryDtoSchema>;
