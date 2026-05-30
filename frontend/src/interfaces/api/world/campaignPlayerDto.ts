import { z } from 'zod';

export const CampaignPlayerDtoSchema = z.object({
  id: z.string().nullable().optional(),
  pseudo: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  campaignRole: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  pronouns: z.string().nullable().optional(),
});

export type CampaignPlayerDto = z.infer<typeof CampaignPlayerDtoSchema>;
