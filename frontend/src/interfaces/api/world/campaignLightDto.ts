import { z } from 'zod';
import { MediaFileDtoShema } from '../media/MediaFileDto';

/** Fields of CampaignDto read where a campaign is embedded (CharacterDto.campaign, WorldDto.campaigns). */
export const CampaignLightDtoSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  worldId: z.string().nullable().optional(),
  world: z
    .object({
      id: z.string(),
      name: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  cover: MediaFileDtoShema.nullable().optional(),
});

export type CampaignLightDto = z.infer<typeof CampaignLightDtoSchema>;
