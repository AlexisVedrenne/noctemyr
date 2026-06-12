export const WEAPON_TYPES = ['unarmed', 'light', 'standard', 'heavy', 'ranged', 'firearm_light', 'firearm_heavy'] as const
export type WeaponType = typeof WEAPON_TYPES[number]

export const WEAPON_LABELS: Record<WeaponType, string> = {
  unarmed:       'Mains nues',
  light:         'Arme légère',
  standard:      'Arme standard',
  heavy:         'Arme lourde',
  ranged:        'Arc / Arbalète',
  firearm_light: 'Arme à feu légère',
  firearm_heavy: 'Arme à feu lourde',
}

export const WEAPON_DICE: Record<WeaponType, string> = {
  unarmed:       '1d6',
  light:         '1d8',
  standard:      '2d6',
  heavy:         '3d6',
  ranged:        '1d8',
  firearm_light: '2d8',
  firearm_heavy: '3d6+2',
}

export interface VestigiaWeapon {
  id: string
  name: string
  type: WeaponType
}

export function weaponDice(w: VestigiaWeapon): string {
  return WEAPON_DICE[w.type]
}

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
  weapons: VestigiaWeapon[]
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
  agilite:      'Esquiver · Acrobaties · Réagir · Discrétion',
  intelligence: 'Analyse · Déduction · Magie · Stratégie',
  instinct:     'Percevoir · Précision · Survivre · Pister',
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
    weapons: [],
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
