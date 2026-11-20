export interface GameSystemDto {
  id: string
  key: string
  label: string
  description: string | null
  rulesContent: string | null
  iconUrl: string | null
  configJson: string | null
  isVisible: boolean
  isDeprecated: boolean
  sortOrder: number
  hasImplementation: boolean
}

export interface UpdateGameSystemDto {
  description: string | null
  rulesContent: string | null
  iconUrl: string | null
  configJson: string | null
  isVisible: boolean
  isDeprecated: boolean
  sortOrder: number
}

/** Result of PUT /character/{id}/sheet. tokenId set when the token's own sheet was patched. Mirror of DTOs/GameSystem/SheetUpdateResultDto.cs. */
export interface SheetUpdateResultDto {
  characterId: string
  tokenId: string | null
  sheetData: string | null
}
