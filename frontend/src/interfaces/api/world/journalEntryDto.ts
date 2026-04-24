import { z } from 'zod';
import { OwnerDtoSchema } from '../user/ownerDto';

export const JournalEntryDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  sessionDate: z.string().nullable().optional(),
  isPublic: z.boolean(),
  campaignId: z.string(),
  author: OwnerDtoSchema.nullable().optional(),
  updatedAt: z.string(),
  createdAt: z.string(),
});

export type JournalEntryDto = z.infer<typeof JournalEntryDtoSchema>;
