import { z } from 'zod';

export const TimelineEventDtoSchema = z.object({
  id: z.string(),
  worldId: z.string(),
  fictiveDate: z.string(),
  sortOrder: z.number(),
  title: z.string(),
  description: z.string(),
  isPublic: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type TimelineEventDto = z.infer<typeof TimelineEventDtoSchema>;
