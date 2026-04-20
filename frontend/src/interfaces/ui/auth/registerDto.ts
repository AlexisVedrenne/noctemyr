// src/interfaces/api/auth.ts
import { z } from 'zod';
import { RoleDtoSchema } from '../../api/user/roleDto'; // on suppose que RoleDto est défini ailleurs

export const RegisterDtoSchema = z.object({
  pseudo: z.string(),
  password: z.string(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  roles: z.array(RoleDtoSchema),
});

export type RegisterDto = z.infer<typeof RegisterDtoSchema>;
