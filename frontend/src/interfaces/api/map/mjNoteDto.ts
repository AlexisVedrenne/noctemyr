import { z } from 'zod';

export const MjNoteDtoSchema = z.object({
  id: z.string(),
  mapStageId: z.string(),
  content: z.string(),
  updatedAt: z.string(),
});

export type MjNoteDto = z.infer<typeof MjNoteDtoSchema>;
