// src/interfaces/api/campaignUserRole.ts
import { z } from 'zod';
import { CampaignDtoSchema } from './campaignDto';
import { UserDtoSchema } from '../user/userDto';

export const CampaignUserRoleDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  campaign: CampaignDtoSchema,
  user: UserDtoSchema,
});

export type CampaignUserRoleDto = z.infer<typeof CampaignUserRoleDtoSchema>;
