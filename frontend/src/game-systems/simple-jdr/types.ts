export type WeaponKey = 'dague' | 'epee' | 'hache_lourde' | 'arc'
export type ArmorKey = 'legere' | 'moyenne' | 'lourde'
export type TalentKey = 'berserker' | 'tireur' | 'mage_ne' | 'agile' | 'medecin' | 'leader'
export type SpellKey = 'projectile_magique' | 'soin' | 'bouclier' | 'explosion'
export type StatKey = 'force' | 'agilite' | 'esprit' | 'social'

export interface SimpleJdrSheet {
  force: number
  agilite: number
  esprit: number
  social: number
  pvMax: number
  pvCurrent: number
  manaMax: number
  manaCurrent: number
  defense: number
  weapon: WeaponKey | null
  armor: ArmorKey | null
  talent: TalentKey | null
  spells: SpellKey[]
  magicEnabled: boolean
  isUnconscious: boolean
  deathSaveSuccesses: number
  deathSaveFailures: number
}

export const WEAPONS: Record<WeaponKey, { label: string; dice: string }> = {
  dague:       { label: 'Dague',        dice: '1d4' },
  epee:        { label: 'Épée',         dice: '1d6' },
  hache_lourde:{ label: 'Hache lourde', dice: '1d8' },
  arc:         { label: 'Arc',          dice: '1d6' },
}

export const ARMORS: Record<ArmorKey, { label: string; defBonus: number; agiPenalty: number }> = {
  legere:  { label: 'Légère',  defBonus: 1, agiPenalty: 0  },
  moyenne: { label: 'Moyenne', defBonus: 2, agiPenalty: -1 },
  lourde:  { label: 'Lourde',  defBonus: 3, agiPenalty: -2 },
}

export const TALENTS: Record<TalentKey, { label: string; description: string }> = {
  berserker: { label: 'Berserker', description: '+2 dégâts sous 5 PV' },
  tireur:    { label: 'Tireur',    description: '+2 attaque à distance' },
  mage_ne:   { label: 'Mage né',  description: '+3 mana' },
  agile:     { label: 'Agile',    description: '+2 initiative' },
  medecin:   { label: 'Médecin',  description: 'Soins doublés hors combat' },
  leader:    { label: 'Leader',   description: 'Alliés proches +1 moral' },
}

export const SPELLS: Record<SpellKey, { label: string; cost: number; effect: string }> = {
  projectile_magique: { label: 'Projectile magique', cost: 1, effect: '1d6 dégâts' },
  soin:               { label: 'Soin',               cost: 2, effect: 'Rend 1d8 PV' },
  bouclier:           { label: 'Bouclier',            cost: 1, effect: '+2 défense 1 tour' },
  explosion:          { label: 'Explosion',           cost: 3, effect: '1d10 zone' },
}

export const STAT_LABELS: Record<StatKey, string> = {
  force:   'Force',
  agilite: 'Agilité',
  esprit:  'Esprit',
  social:  'Social',
}

export function defaultSheet(): SimpleJdrSheet {
  return {
    force: 0, agilite: 0, esprit: 0, social: 0,
    pvMax: 10, pvCurrent: 10,
    manaMax: 0, manaCurrent: 0,
    defense: 10,
    weapon: null, armor: null, talent: null,
    spells: [],
    magicEnabled: false,
    isUnconscious: false,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
  }
}

export function parseSheet(sheetData: string | null | undefined): SimpleJdrSheet {
  if (!sheetData) return defaultSheet()
  try {
    return JSON.parse(sheetData) as SimpleJdrSheet
  } catch {
    return defaultSheet()
  }
}
