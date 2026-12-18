/**
 * A game system and its place on this instance (visible, deprecated, order). Logo, summary and
 * rules ship with the front code: useSystemMeta (game-systems/core).
 */
export interface GameSystemDto {
  id: string
  key: string
  label: string
  isVisible: boolean
  isDeprecated: boolean
  sortOrder: number
  hasImplementation: boolean
}

export interface UpdateGameSystemDto {
  isVisible: boolean
  isDeprecated: boolean
}

/** Result of PUT /character/{id}/sheet. tokenId set when the token's own sheet was patched. Mirror of DTOs/GameSystem/SheetUpdateResultDto.cs. */
export interface SheetUpdateResultDto {
  characterId: string
  tokenId: string | null
  sheetData: string | null
}
