import { z } from 'zod';

export const LoreArticleDtoSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  characterId: z.string().nullable().optional(),
  characterName: z.string().nullable().optional(),
  characterMediaFileId: z.string().nullable().optional(),
  authorId: z.string().nullable().optional(),
  /** May the requesting user edit or delete it (world owner, or its author). */
  canEdit: z.boolean().optional(),
  title: z.string(),
  content: z.string(),
  isPublic: z.boolean(),
  tags: z.array(z.string()),
  order: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type LoreArticleDto = z.infer<typeof LoreArticleDtoSchema>;
