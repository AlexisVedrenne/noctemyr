import { z } from 'zod';
import { WorldDtoSchema } from './worldDto';
import { CampaignPlayerDtoSchema } from './campaignPlayerDto';
import { MapDtoSchema } from '../map/mapDto';
import { CharacterDtoSchema } from './characterDto';
import { ChatMessageDtoSchema } from './chatMessageDto';
import { MediaFileDtoSchema } from '../media/MediaFileDto';

export const CampaignDtoSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  cover: MediaFileDtoSchema.nullable().optional(),
  coverMediaFileId: z.string().nullable().optional(),
  tags: z.string().nullable().optional(),
  isPublic: z.boolean().nullable().optional(),
  gameSystemKey: z.string().nullable().optional(),
  /** Ambiance of the campaign (catalogue key); null = its game system's. */
  ambianceKey: z.string().nullable().optional(),
  settingsJson: z.string().nullable().optional(),
  /** Settings of the game system (generic: stats, gauges, dice), JSON; changed by PUT campaign/{id}/system-config. */
  gameSystemConfig: z.string().nullable().optional(),
  world: z
    .lazy(() => WorldDtoSchema)
    .nullable()
    .optional(),
  worldId: z.string().nullable().optional(),
  players: z.array(CampaignPlayerDtoSchema).nullable().optional(),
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
