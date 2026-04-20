// src/interfaces/api/user.ts
import { z } from 'zod';

export const UserLightDtoSchema = z.object({
  id: z.string().nullable().optional(),
  pseudo: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
});

export type UserLightDto = z.infer<typeof UserLightDtoSchema>;
