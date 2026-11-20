// src/interfaces/api/user.ts
import { z } from 'zod';
import { RoleDtoSchema } from './roleDto';
import { MediaFileDtoSchema } from '../media/MediaFileDto';
import { WorldDtoSchema } from '../world/worldDto';
import { CampaignDtoSchema } from '../world/campaignDto';
import { CharacterDtoSchema } from '../world/characterDto';

export const UserDtoSchema = z.object({
  id: z.string().nullable().optional(),
  pseudo: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  picture: MediaFileDtoSchema.nullable().optional(),
  roles: z.array(RoleDtoSchema).nullable().optional(),
  worlds: z.array(WorldDtoSchema).nullable().optional(),
  campaigns: z.array(CampaignDtoSchema).nullable().optional(),
  characters: z.array(CharacterDtoSchema).nullable().optional(),
  lastLogin: z.string(), // Date en JSON = string ISO
});

export type UserDto = z.infer<typeof UserDtoSchema>;
