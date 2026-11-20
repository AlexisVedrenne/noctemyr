import { z } from 'zod';

export const MediaFileDtoSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  name: z.string().nullable().optional(),
  path: z.string().nullable().optional(),
  mimeType: z.string().nullable().optional(),
  size: z.number().nullable().optional(),
  isActive: z.boolean().nullable().optional(),
  isResource: z.boolean().nullable().optional(),
  folderId: z.string().uuid().nullable().optional(),
  uploadedById: z.string().uuid().nullable().optional(),
  uploadedBy: z.any().nullable().optional(), // UserDto si tu le veux typé
  createdAt: z.string().nullable().optional(),
});

export type MediaFileDto = z.infer<typeof MediaFileDtoSchema>;
