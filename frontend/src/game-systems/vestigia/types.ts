export interface VestigiaSheet {
  force: number
  agilite: number
  intelligence: number
  instinct: number
  presence: number
  vitalite: number
  pvMax: number
  pvCurrent: number
  enduranceMax: number
  enduranceCurrent: number
  resistance: number
  affinity: string | null
  statPool: number
}

export const STAT_KEYS = ['force', 'agilite', 'intelligence', 'instinct', 'presence', 'vitalite'] as const
export type StatKey = typeof STAT_KEYS[number]

export const STAT_LABELS: Record<StatKey, string> = {
  force:        'Force',
  agilite:      'Agilité',
  intelligence: 'Intelligence',
  instinct:     'Instinct',
  presence:     'Présence',
  vitalite:     'Vitalité',
}

export const STAT_COVERS: Record<StatKey, string> = {
  force:        'Frapper · Briser · Projeter · Soulever',
  agilite:      'Esquiver · Acrobaties · Précision · Discrétion',
  intelligence: 'Analyse · Déduction · Magie · Stratégie',
  instinct:     'Percevoir · Réagir · Survivre · Pister',
  presence:     'Intimider · Persuader · Inspirer',
  vitalite:     'Endurer · Tenir debout · Récupérer',
}

export function defaultSheet(): VestigiaSheet {
  return {
    force: 0, agilite: 0, intelligence: 0, instinct: 0, presence: 0, vitalite: 0,
    pvMax: 30, pvCurrent: 30,
    enduranceMax: 20, enduranceCurrent: 20,
    resistance: 0,
    affinity: null,
    statPool: 7,
  }
}

export function parseSheet(raw: string | null | undefined): VestigiaSheet {
  if (!raw) return defaultSheet()
  try {
    return { ...defaultSheet(), ...JSON.parse(raw) }
  } catch {
    return defaultSheet()
  }
}

export function statPool(sheet: VestigiaSheet): { used: number; total: number } {
  const used = sheet.force + sheet.agilite + sheet.intelligence + sheet.instinct + sheet.presence + sheet.vitalite
  return { used, total: sheet.statPool }
}
