import { z } from 'zod';
import { OwnerDtoSchema } from '../user/ownerDto';
import { MediaFileDtoShema } from '../media/MediaFileDto';

const CampaignLightDtoSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  cover: MediaFileDtoShema.nullable().optional(),
});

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
  campaigns: z.array(CampaignLightDtoSchema).nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

export type WorldDto = z.infer<typeof WorldDtoSchema>;
