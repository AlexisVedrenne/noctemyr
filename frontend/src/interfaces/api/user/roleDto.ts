// src/interfaces/api/role.ts
import { z } from 'zod';

export const RoleDtoSchema = z.object({
  id: z.string(), // Guid représenté en TS comme string
  name: z.string(),
  description: z.string(),
});

export type RoleDto = z.infer<typeof RoleDtoSchema>;
