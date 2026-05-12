import { z } from 'zod';

export const GameSystemDtoSchema = z.object({
  key: z.string(),
  label: z.string(),
  description: z.string().nullable().optional(),
});

export type GameSystemDto = z.infer<typeof GameSystemDtoSchema>;
