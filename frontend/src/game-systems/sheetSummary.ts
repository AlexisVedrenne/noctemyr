export interface SheetResourceSummary {
  key: string
  current: number
  max: number
  color: 'hp' | 'mana' | 'vigueur' | 'default'
}

export interface SheetSummary {
  resources: SheetResourceSummary[]
}
