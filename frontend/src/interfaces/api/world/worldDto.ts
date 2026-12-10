import { z } from 'zod';
import { OwnerDtoSchema } from '../user/ownerDto';
import { MediaFileDtoSchema } from '../media/MediaFileDto';
import { CampaignLightDtoSchema } from './campaignLightDto';

export const WorldDtoSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  owner: z
    .lazy(() => OwnerDtoSchema)
    .nullable()
    .optional(),
  cover: z
    .lazy(() => MediaFileDtoSchema)
    .nullable()
    .optional(),
  // The parent world is this one: not repeated on each campaign.
  campaigns: z.array(CampaignLightDtoSchema.omit({ world: true })).nullable().optional(),
  /** Lore articles and timeline events the reader can see (world list only). */
  loreCount: z.number().nullable().optional(),
  eventCount: z.number().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

export type WorldDto = z.infer<typeof WorldDtoSchema>;
