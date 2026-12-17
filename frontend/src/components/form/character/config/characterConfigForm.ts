import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';

export type CharacterConfigTab = 'general' | 'apparence' | 'vision' | 'lumiere';
export type VisionMode = 'basic' | 'darkvision' | 'blindsight' | 'truesight';
export type { LightAnimation } from 'src/pixi/lightAnimations';
import type { LightAnimation } from 'src/pixi/lightAnimations';

/** Fields edited by the character config dialog. */
export interface CharacterConfigForm {
  id: string;
  name: string;
  typeId: string | null;
  ownerId: string | null;
  mediaFileId: string | null;
  tokenMediaFileId: string | null;
  tokenWidthCells: number;
  tokenHeightCells: number;
  tokenScaleRatio: number;
  tokenOpacity: number;
  visionEnabled: boolean;
  visionRangeMeters: number;
  visionAngleDeg: number;
  visionMode: VisionMode;
  lightEnabled: boolean;
  lightRangeMeters: number;
  lightAttenuationMeters: number;
  lightAngleDeg: number;
  lightColorHex: string;
  lightIntensity: number;
  lightAnimation: LightAnimation;
  lightAnimationSpeed: number;
  lightAnimationIntensity: number;
  lightVisibilityRange: number;
  isLore: boolean;
  hideNameForPlayers: boolean;
  isBoss: boolean;
  tokensShareSheet: boolean;
  tokensShareInventory: boolean;
  wardrobeFolderId: string | null;
  folderId: string | null;
}

export function formFromCharacter(c: CharacterDto): CharacterConfigForm {
  return {
    id: c.id,
    name: c.name,
    typeId: c.type?.id || null,
    ownerId: c.owner?.id || null,
    mediaFileId: c.mediaFileId || null,
    tokenMediaFileId: c.tokenMediaFileId || null,
    tokenWidthCells: c.tokenWidthCells ?? 1,
    tokenHeightCells: c.tokenHeightCells ?? 1,
    tokenScaleRatio: c.tokenScaleRatio ?? 1,
    tokenOpacity: c.tokenOpacity ?? 1,
    visionEnabled: c.visionEnabled ?? false,
    visionRangeMeters: c.visionRangeMeters ?? 0,
    visionAngleDeg: c.visionAngleDeg ?? 360,
    visionMode: c.visionMode ?? 'basic',
    lightEnabled: c.lightEnabled ?? false,
    lightRangeMeters: c.lightRangeMeters ?? 0,
    lightAttenuationMeters: c.lightAttenuationMeters ?? 0,
    lightAngleDeg: c.lightAngleDeg ?? 360,
    lightColorHex: c.lightColorHex ?? '#ffffff',
    lightIntensity: c.lightIntensity ?? 1,
    lightAnimation: c.lightAnimation ?? 'none',
    lightAnimationSpeed: c.lightAnimationSpeed ?? 0.5,
    lightAnimationIntensity: c.lightAnimationIntensity ?? 0.5,
    lightVisibilityRange: c.lightVisibilityRange ?? 0,
    isLore: c.isLore ?? false,
    hideNameForPlayers: c.hideNameForPlayers ?? false,
    isBoss: c.isBoss ?? false,
    tokensShareSheet: c.tokensShareSheet ?? true,
    tokensShareInventory: c.tokensShareInventory ?? true,
    wardrobeFolderId: c.wardrobeFolderId || null,
    folderId: c.folderId || null,
  };
}

/** PUT /character payload (the server writes each listed field). */
export function payloadFromForm(character: CharacterDto, f: CharacterConfigForm, campaignId: string): CharacterDto {
  return {
    id: f.id,
    name: f.name,
    type: { id: f.typeId },
    owner: f.ownerId ? { id: f.ownerId } : undefined,
    mediaFileId: f.mediaFileId as string,
    tokenMediaFileId: f.tokenMediaFileId || undefined,
    tokenWidthCells: f.tokenWidthCells,
    tokenHeightCells: f.tokenHeightCells,
    tokenScaleRatio: f.tokenScaleRatio,
    tokenOpacity: f.tokenOpacity,
    visionEnabled: f.visionEnabled,
    visionRangeMeters: f.visionRangeMeters,
    visionAngleDeg: f.visionAngleDeg,
    visionMode: f.visionMode,
    lightEnabled: f.lightEnabled,
    lightRangeMeters: f.lightRangeMeters,
    lightAttenuationMeters: f.lightAttenuationMeters,
    lightAngleDeg: f.lightAngleDeg,
    lightColorHex: f.lightColorHex,
    lightIntensity: f.lightIntensity,
    lightAnimation: f.lightAnimation,
    lightAnimationSpeed: f.lightAnimationSpeed,
    lightAnimationIntensity: f.lightAnimationIntensity,
    lightVisibilityRange: f.lightVisibilityRange,
    isLore: f.isLore,
    hideNameForPlayers: f.hideNameForPlayers,
    isBoss: f.isBoss,
    tokensShareSheet: f.tokensShareSheet,
    tokensShareInventory: f.tokensShareInventory,
    wardrobeFolderId: f.wardrobeFolderId || undefined,
    folderId: f.folderId || null,
    campaign: { id: campaignId },
    inventory: character.inventory,
    tokens: character.tokens,
  } as unknown as CharacterDto;
}

/** Owner select value meaning "no player": the character belongs to the GM. */
export const NO_OWNER = 'none';

/** Owner options: "no player" first, then the campaign's members. */
export function ownerOptionsOf(
  players: OwnerDto[],
  noOwnerLabel: string,
): { label: string; value: string }[] {
  return [
    { label: noOwnerLabel, value: NO_OWNER },
    ...players.flatMap((o) => (o.id
      ? [{ label: o.pseudo || `${o.firstName || ''} ${o.lastName || ''}`.trim(), value: o.id }]
      : [])),
  ];
}

/** Folder options shown as "Parent / Child". */
export function flattenTree<T extends { id: string; name: string }>(
  roots: T[],
  children: (node: T) => T[],
  prefix = '',
): { label: string; value: string }[] {
  const result: { label: string; value: string }[] = [];
  for (const node of roots) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    result.push({ label, value: node.id });
    result.push(...flattenTree(children(node), children, label));
  }
  return result;
}
