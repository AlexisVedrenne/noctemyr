// src/interfaces/api/character.ts
import { z } from 'zod';
import { CharacterTypeDtoSchema } from './characterTypeDto';
import { OwnerDtoSchema } from '../user/ownerDto';
import { CampaignLightDtoSchema } from './campaignLightDto';
import { PublicSheetDtoSchema } from './publicSheetDto';

export const CharacterDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  type: CharacterTypeDtoSchema.nullable(),
  inventory: z.string().nullable(),
  owner: z.lazy(() => OwnerDtoSchema).nullable(),
  campaign: z.lazy(() => CampaignLightDtoSchema),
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
  lightAnimation: z.enum(["none", "torch", "fire", "flicker", "pulse", "breathe", "magic", "strobe", "emergency", "waves", "chroma", "ghost"]).optional(),
  lightAnimationSpeed: z.number().optional(),
  lightAnimationIntensity: z.number().optional(),
  lightVisibilityRange: z.number().optional(),
  // Boss: big health bar while one of its tokens is in the combat.
  isBoss: z.boolean().optional(),
  isLore: z.boolean().optional(),
  hideNameForPlayers: z.boolean().optional(),
  folderId: z.string().nullable().optional(),
  sheetData: z.string().nullable().optional(),
  // Players only, in place of the sheet of a GM's character.
  publicSheet: PublicSheetDtoSchema.nullable().optional(),
  // true (défaut) = tous les tokens partagent la fiche ; false = une copie par token.
  tokensShareSheet: z.boolean().nullable().optional(),
  // false = each token has its own inventory (the character's is the template).
  tokensShareInventory: z.boolean().nullable().optional(),
  // Shared character: false = this campaign turned the sync off (own sheet, look, vision, light, inventory).
  isSynced: z.boolean().nullable().optional(),
  // Every campaign it takes part in, origin first. More than one = shared across campaigns.
  campaigns: z.array(z.object({ id: z.string(), name: z.string(), isOrigin: z.boolean() })).nullable().optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type CharacterDto = z.infer<typeof CharacterDtoSchema>;
export type CharacterCampaignDto = NonNullable<CharacterDto['campaigns']>[number];

/** A character of the world that a GM may add to one of their campaigns. */
export interface AvailableCharacterDto {
  id: string;
  name: string;
  type?: { id: string; name: string } | null;
  mediaFileId?: string | null;
  tokenMediaFileId?: string | null;
  owner?: { id: string; pseudo: string } | null;
  campaigns: CharacterCampaignDto[];
  sameGameSystem: boolean;
  gameSystemKey: string;
  ownerIsMember: boolean;
}
