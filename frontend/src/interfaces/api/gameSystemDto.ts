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
