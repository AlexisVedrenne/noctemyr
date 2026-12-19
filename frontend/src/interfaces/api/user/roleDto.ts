// src/interfaces/api/role.ts
import { z } from 'zod';

export const RoleDtoSchema = z.object({
  id: z.string(), // Guid représenté en TS comme string
  name: z.string(),
  // Seeded roles have no description: older servers send null (sign-in failed on it).
  description: z.string().nullable().optional(),
});

export type RoleDto = z.infer<typeof RoleDtoSchema>;
