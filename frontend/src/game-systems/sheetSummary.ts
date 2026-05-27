export interface SheetResourceSummary {
  key: string
  current: number
  max: number
  color: 'hp' | 'mana' | 'default'
}

export interface SheetSummary {
  resources: SheetResourceSummary[]
}
