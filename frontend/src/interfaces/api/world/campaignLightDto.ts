import { z } from 'zod';
import { MediaFileDtoSchema } from '../media/MediaFileDto';
import { CampaignPlayerDtoSchema } from './campaignPlayerDto';

/** Fields of CampaignDto read where a campaign is embedded (CharacterDto.campaign, WorldDto.campaigns). */
export const CampaignLightDtoSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  gameSystemKey: z.string().nullable().optional(),
  worldId: z.string().nullable().optional(),
  world: z
    .object({
      id: z.string(),
      name: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  cover: MediaFileDtoSchema.nullable().optional(),
  /** Members with their role and colour (sent in WorldDto.campaigns). */
  players: z.array(CampaignPlayerDtoSchema).nullable().optional(),
});

export type CampaignLightDto = z.infer<typeof CampaignLightDtoSchema>;
