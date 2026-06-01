import { z } from 'zod';

export const StagePortalDtoSchema = z.object({
  id: z.string(),
  sourceStageId: z.string(),
  targetStageId: z.string(),
  posX: z.number(),
  posY: z.number(),
  targetX: z.number(),
  targetY: z.number(),
  returnPortalId: z.string().nullable().optional(),
  label: z.string().nullable().optional(),
  icon: z.string(),
});

export type StagePortalDto = z.infer<typeof StagePortalDtoSchema>;
