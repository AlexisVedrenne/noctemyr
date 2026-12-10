// src/interfaces/api/characterType.ts
import { z } from 'zod';

export const CharacterTypeDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string().nullable(),
  /** Characters using it (admin list). */
  characterCount: z.number().optional(),
  /** Account that owns it: each account has its own types. */
  ownerId: z.string().nullable().optional(),
});

export type CharacterTypeDto = z.infer<typeof CharacterTypeDtoSchema>;
