import { z } from 'zod';
import { CharacterDtoSchema } from './characterDto';

export const ChatMessageDtoSchema = z.object({
  id: z.string(),
  content: z.string(),
  author: z.lazy(() => CharacterDtoSchema).nullable().optional(),
  senderPseudo: z.string().default(''),
  senderUserId: z.string().nullable().optional(),
  campaign: z.object({ id: z.string().optional() }).passthrough().nullable().optional(),
  isShow: z.boolean(),
  targetUserId: z.string().nullable().optional(),
  messageType: z.number().default(0),
  diceFormula: z.string().nullable().optional(),
  diceTotal: z.number().nullable().optional(),
  diceDetails: z.string().nullable().optional(),
  diceLabel: z.string().nullable().optional(),
  updatedAt: z.string(),
  createdAt: z.string(),
});

export type ChatMessageDto = z.infer<typeof ChatMessageDtoSchema>;
