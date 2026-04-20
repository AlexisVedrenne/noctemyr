// src/interfaces/api/owner.ts
import { z } from 'zod';

export const OwnerDtoSchema = z.object({
  id: z.string().nullable().optional(),
  pseudo: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
});

export type OwnerDto = z.infer<typeof OwnerDtoSchema>;
