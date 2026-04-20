// src/interfaces/api/characterType.ts
import { z } from 'zod';

export const CharacterTypeDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
});

export type CharacterTypeDto = z.infer<typeof CharacterTypeDtoSchema>;
