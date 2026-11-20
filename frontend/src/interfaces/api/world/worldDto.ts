import { z } from 'zod';
import { OwnerDtoSchema } from '../user/ownerDto';
import { MediaFileDtoShema } from '../media/MediaFileDto';
import { CampaignLightDtoSchema } from './campaignLightDto';

export const WorldDtoSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  owner: z
    .lazy(() => OwnerDtoSchema)
    .nullable()
    .optional(),
  cover: z
    .lazy(() => MediaFileDtoShema)
    .nullable()
    .optional(),
  // The parent world is this one: not repeated on each campaign.
  campaigns: z.array(CampaignLightDtoSchema.omit({ world: true })).nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

export type WorldDto = z.infer<typeof WorldDtoSchema>;
