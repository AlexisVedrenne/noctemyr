import { z } from 'zod';

export const CharacterFolderDtoSchema = z.object({
  id: z.string(),
  campaignId: z.string(),
  name: z.string(),
  parentFolderId: z.string().nullable().optional(),
});

export type CharacterFolderDto = z.infer<typeof CharacterFolderDtoSchema>;
