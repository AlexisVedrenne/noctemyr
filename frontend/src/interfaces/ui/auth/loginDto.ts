// src/interfaces/api/auth.ts
import { z } from 'zod';

export const LoginDtoSchema = z.object({
  pseudo: z.string(),
  password: z.string(),
});

export type LoginDto = z.infer<typeof LoginDtoSchema>;
