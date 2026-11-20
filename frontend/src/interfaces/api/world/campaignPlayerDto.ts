import { z } from 'zod';
import { MediaFileDtoSchema } from '../media/MediaFileDto';

export const CampaignPlayerDtoSchema = z.object({
  id: z.string().nullable().optional(),
  pseudo: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  campaignRole: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  pronouns: z.string().nullable().optional(),
  picture: MediaFileDtoSchema.nullable().optional(),
});

export type CampaignPlayerDto = z.infer<typeof CampaignPlayerDtoSchema>;
