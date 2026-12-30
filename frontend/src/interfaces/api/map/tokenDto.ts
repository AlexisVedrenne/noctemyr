// src/interfaces/api/token.ts
import { z } from 'zod';
import { CharacterTypeDtoSchema } from '../world/characterTypeDto';
import { OwnerDtoSchema } from '../user/ownerDto';
import { PublicSheetDtoSchema } from '../world/publicSheetDto';
import type { TokenConditionDto } from './tokenConditionDto';

export const MapStageLightDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  width: z.number(),
  height: z.number(),
  level: z.number(),
  mediaFileId: z.string().optional(),
});

export const CharacterLightDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  name: z.string(),
  hideNameForPlayers: z.boolean().optional(),
  type: CharacterTypeDtoSchema.nullable(),
  inventory: z.string().nullable(),
  owner: z.lazy(() => OwnerDtoSchema).nullable(),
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
  visionMode: z.enum(['basic', 'darkvision', 'blindsight', 'truesight']).optional(),

  // Lumière
  lightEnabled: z.boolean().optional(),
  lightRangeMeters: z.number().optional(),
  lightAttenuationMeters: z.number().optional(),
  lightAngleDeg: z.number().optional(),
  lightColorHex: z.string().optional(),
  lightIntensity: z.number().optional(),
  lightAnimation: z.enum(['none', 'torch', 'fire', 'flicker', 'pulse', 'breathe', 'magic', 'strobe', 'emergency', 'waves', 'chroma', 'ghost']).optional(),
  lightAnimationSpeed: z.number().optional(),
  lightAnimationIntensity: z.number().optional(),
  lightVisibilityRange: z.number().optional(),
  isBoss: z.boolean().optional(),
  sheetData: z.string().nullable().optional(),
  // Players only, in place of the sheet of a GM's character. Read it with publicSheet().
  publicSheet: PublicSheetDtoSchema.nullable().optional(),
  tokensShareSheet: z.boolean().nullable().optional(),
  tokensShareInventory: z.boolean().nullable().optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export const TokenDtoSchema = z.object({
  id: z.string(), // Guid en TS = string
  positionX: z.number(),
  positionY: z.number(),
  rotation: z.number(),
  stageId: z.string(),
  stage: z.lazy(() => MapStageLightDtoSchema),
  character: z.lazy(() => CharacterLightDtoSchema),
  // Fiche propre au token (perso non lié). Lire via tokenSheet(), jamais directement.
  sheetData: z.string().nullable().optional(),
  publicSheet: PublicSheetDtoSchema.nullable().optional(),
  // Players only: number of this token when its character has several on the level (tokenLabel.ts).
  labelNumber: z.number().nullable().optional(),
  conditions: z.array(z.any()).optional(),
  updatedAt: z.string(), // Date en JSON = string ISO
  createdAt: z.string(),
});

export type CharacterLightDto = z.infer<typeof CharacterLightDtoSchema>;
export type TokenDto = z.infer<typeof TokenDtoSchema> & { conditions: TokenConditionDto[] };
