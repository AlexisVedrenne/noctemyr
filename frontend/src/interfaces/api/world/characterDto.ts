// src/interfaces/api/character.ts
import { z } from 'zod';
import { CharacterTypeDtoSchema } from './characterTypeDto';
import { OwnerDtoSchema } from '../user/ownerDto';
import { TokenDtoSchema } from '../map/tokenDto';
import { CampaignLightDtoSchema } from './campaignLightDto';

export const CharacterDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  type: CharacterTypeDtoSchema.nullable(),
  inventory: z.string().nullable(),
  owner: z.lazy(() => OwnerDtoSchema).nullable(),
  campaign: z.lazy(() => CampaignLightDtoSchema),
  tokens: z.array(z.lazy(() => TokenDtoSchema)),
  mediaFileId: z.string().nullable(),
  tokenMediaFileId: z.string().nullable().optional(),
  wardrobeFolderId: z.string().nullable().optional(),

  // Apparence du jeton sur la grille
  tokenWidthCells: z.number().optional(),
  tokenHeightCells: z.number().optional(),
  tokenScaleRatio: z.number().optional(),
  tokenOpacity: z.number().optional(),

  // Vision
  visionEnabled: z.boolean().optional(),
  visionRangeMeters: z.number().optional(),
  visionAngleDeg: z.number().optional(),
  visionMode: z
    .enum(["basic", "darkvision", "blindsight", "truesight"])
    .optional(),

  // Lumière
  lightEnabled: z.boolean().optional(),
  lightRangeMeters: z.number().optional(),
  lightAttenuationMeters: z.number().optional(),
  lightAngleDeg: z.number().optional(),
  lightColorHex: z.string().optional(),
  lightIntensity: z.number().optional(),
  lightAnimation: z.enum(["none", "torch", "fire", "flicker", "pulse", "breathe", "magic", "strobe", "emergency"]).optional(),
  lightVisibilityRange: z.number().optional(),
  isLore: z.boolean().optional(),
  hideNameForPlayers: z.boolean().optional(),
  folderId: z.string().nullable().optional(),
  sheetData: z.string().nullable().optional(),
  // true (défaut) = tous les tokens partagent la fiche ; false = une copie par token.
  tokensShareSheet: z.boolean().nullable().optional(),
  // false = each token has its own inventory (the character's is the template).
  tokensShareInventory: z.boolean().nullable().optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type CharacterDto = z.infer<typeof CharacterDtoSchema>;
