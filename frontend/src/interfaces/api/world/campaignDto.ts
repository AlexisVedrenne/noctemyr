import { z } from 'zod';
import { WorldDtoSchema } from './worldDto';
import { UserLightDtoSchema } from '../user/userLigthDto';
import { MapDtoSchema } from '../map/mapDto';
import { CharacterDtoSchema } from './characterDto';
import { ChatMessageDtoSchema } from './chatMessageDto';

export const CampaignDtoSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  world: z
    .lazy(() => WorldDtoSchema)
    .nullable()
    .optional(),
  worldId: z.string().nullable().optional(),
  players: z.array(UserLightDtoSchema).nullable().optional(),
  maps: z
    .array(z.lazy(() => MapDtoSchema))
    .nullable()
    .optional(),
  characters: z
    .array(z.lazy(() => CharacterDtoSchema))
    .nullable()
    .optional(),
  messages: z
    .array(z.lazy(() => ChatMessageDtoSchema))
    .nullable()
    .optional(),
  updatedAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

// ✅ Zod génère automatiquement le type TypeScript correspondant
export type CampaignDto = z.infer<typeof CampaignDtoSchema>;
