import { api } from 'src/boot/axios';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { campaignParams } from 'src/utils/campaignContext';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { PublicSheetDto } from 'src/interfaces/api/world/publicSheetDto';
import type { SheetUpdateResultDto } from 'src/interfaces/api/gameSystemDto';
import type { CombatTarget } from '../combatTypes';

/**
 * Single entry point for reading and writing a character sheet.
 *
 * A character either shares one sheet across all its tokens (`tokensShareSheet`, default)
 * or gives each token its own copy (`token.sheetData`, e.g. 5 goblins = 5 sheets).
 * Always pass the tokenId when you have one: the server decides which sheet to patch.
 */
export interface SheetRef {
  characterId: string;
  tokenId?: string | null | undefined;
}

/** Ref of a combat target's sheet. */
export function targetSheetRef(t: CombatTarget): SheetRef {
  return { characterId: t.characterId ?? '', tokenId: t.tokenId };
}

/** Sheet shown for a token: its own copy if it has one, else its character's. */
export function tokenSheet(token: TokenDto | null | undefined): string | null | undefined {
  if (!token) return undefined;
  return token.sheetData ?? token.character?.sheetData;
}

/**
 * What a player knows of a GM's character, whose sheet they never receive; null = the sheet is not
 * hidden (GM, or a player's character), read it with `tokenSheet`.
 */
export function publicSheet(token: TokenDto | null | undefined): PublicSheetDto | null {
  return token?.publicSheet ?? token?.character?.publicSheet ?? null;
}

function findToken(tokenId: string): TokenDto | undefined {
  return TokenStore().allTokens.find((t) => t.id === tokenId);
}

/** Current sheet behind a ref, from the stores. */
export function readSheet(ref: SheetRef): string | null | undefined {
  if (ref.tokenId) {
    const token = findToken(ref.tokenId);
    if (token?.sheetData) return token.sheetData;
  }
  const character = CharacterStore().currentCharacters.find((c) => String(c.id) === String(ref.characterId));
  if (character?.sheetData) return character.sheetData;
  return ref.tokenId ? findToken(ref.tokenId)?.character?.sheetData : undefined;
}

/** `publicSheet` of the token behind a ref; of its character when the token is out of the player's sight. */
export function readPublicSheet(ref: SheetRef): PublicSheetDto | null {
  const token = ref.tokenId ? findToken(ref.tokenId) : undefined;
  if (token) return publicSheet(token);
  return CharacterStore().currentCharacters.find((c) => String(c.id) === String(ref.characterId))?.publicSheet ?? null;
}

/** Apply a sheet change (local save or realtime event) to every store that holds it. */
export function applySheetUpdate(res: SheetUpdateResultDto): void {
  if (res.sheetData == null && !res.tokenId) return;
  const tokenStore = TokenStore();
  if (res.tokenId) {
    const token = findToken(res.tokenId);
    if (token) token.sheetData = res.sheetData ?? null;
    return;
  }
  const character = CharacterStore().currentCharacters.find((c) => String(c.id) === String(res.characterId));
  if (character) character.sheetData = res.sheetData ?? null;
  for (const t of tokenStore.allTokens) {
    if (t.character && String(t.character.id) === String(res.characterId)) {
      t.character.sheetData = res.sheetData ?? null;
    }
  }
}

/** Patch a sheet. Returns the full new sheet JSON (or null if the server sent none). */
export async function saveSheet(ref: SheetRef, patch: Record<string, unknown>): Promise<string | null> {
  // The campaign being played: a shared character's sheet depends on it.
  const params = { ...campaignParams(ref.characterId), ...(ref.tokenId ? { tokenId: ref.tokenId } : {}) };
  const res = await api.put<SheetUpdateResultDto>(`/character/${ref.characterId}/sheet`, patch, { params });
  applySheetUpdate(res.data);
  return res.data.sheetData ?? null;
}
