// src/interfaces/api/chatMessage.ts
import { z } from 'zod';
import { CharacterDtoSchema } from './characterDto';
import { CampaignDtoSchema } from './campaignDto';

export const ChatMessageDtoSchema: z.ZodType<object> = z.object({
  id: z.string(), // Guid en TS = string
  content: z.string(),
  author: z.lazy(() => CharacterDtoSchema),
  campaign: z.lazy(() => CampaignDtoSchema),
  isShow: z.boolean(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type ChatMessageDto = z.infer<typeof ChatMessageDtoSchema>;
