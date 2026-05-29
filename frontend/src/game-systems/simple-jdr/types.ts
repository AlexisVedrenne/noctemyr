export type WeaponKey = 'dague' | 'epee' | 'hache_lourde' | 'arc'
export type ArmorKey = 'legere' | 'moyenne' | 'lourde'
export type TalentKey = 'berserker' | 'tireur' | 'mage_ne' | 'agile'
export type SpellKey =
  | 'projectile_magique' | 'givre' | 'eclair'
  | 'soin' | 'bouclier' | 'lien_mystique'
  | 'explosion' | 'tempete' | 'resurrection'
export type TechniqueKey =
  | 'frappe_puissante' | 'parade' | 'cri_de_guerre'
  | 'tir_precis' | 'esquive' | 'riposte'
  | 'premiers_secours' | 'intimidation'
export type StatKey = 'force' | 'agilite' | 'esprit' | 'social'
export type SpellTier = 1 | 2 | 3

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
  techniques: (TechniqueKey | null)[]
  magicEnabled: boolean
  statPool: number
}

export const WEAPONS: Record<WeaponKey, { label: string; dice: string; requires?: Partial<Record<StatKey, number>> }> = {
  dague:        { label: 'Dague',        dice: '1d4' },
  epee:         { label: 'Épée',         dice: '1d6', requires: { force: 1 } },
  hache_lourde: { label: 'Hache lourde', dice: '1d8', requires: { force: 3 } },
  arc:          { label: 'Arc',          dice: '1d6', requires: { agilite: 1 } },
}

export const ARMORS: Record<ArmorKey, { label: string; defBonus: number; agiPenalty: number; requires?: Partial<Record<StatKey, number>> }> = {
  legere:  { label: 'Légère',  defBonus: 1, agiPenalty: 0,  requires: { force: 1 } },
  moyenne: { label: 'Moyenne', defBonus: 2, agiPenalty: -1, requires: { force: 2 } },
  lourde:  { label: 'Lourde',  defBonus: 3, agiPenalty: -2, requires: { force: 3 } },
}

export const TALENTS: Record<TalentKey, { label: string; description: string }> = {
  berserker: { label: 'Berserker', description: '+2 dégâts sous 10 PV' },
  tireur:    { label: 'Tireur',    description: '+2 attaque à distance' },
  mage_ne:   { label: 'Mage né',  description: '10+esprit mana max' },
  agile:     { label: 'Agile',    description: '+2 initiative' },

}

export interface SpellDefinition {
  label: string
  cost: number
  effect: string
  tier: SpellTier
}

export const SPELLS: Record<SpellKey, SpellDefinition> = {
  // Tier 1 — 1 mana
  projectile_magique: { label: 'Projectile',    cost: 1, effect: '1d4+esprit dégâts',        tier: 1 },
  givre:              { label: 'Givre',          cost: 1, effect: '1d4 dégâts, cible ralentie', tier: 1 },
  eclair:             { label: 'Éclair',         cost: 1, effect: '1d4 dégâts, cible −2 atk',  tier: 1 },
  // Tier 2 — 2 mana
  soin:               { label: 'Soin',           cost: 2, effect: '1d8 PV récupérés',          tier: 2 },
  bouclier:           { label: 'Bouclier',       cost: 2, effect: '+3 défense 1 tour',          tier: 2 },
  lien_mystique:      { label: 'Lien mystique',  cost: 2, effect: 'Cible immobilisée 1 tour',   tier: 2 },
  // Tier 3 — 3 mana
  explosion:          { label: 'Explosion',      cost: 3, effect: '1d10+esprit, zone',          tier: 3 },
  tempete:            { label: 'Tempête',        cost: 3, effect: '2d6 à tous ennemis proches', tier: 3 },
  resurrection:       { label: 'Résurrection',   cost: 3, effect: 'Cible à 0 PV → 1d8 PV',    tier: 3 },
}

export interface TechniqueDefinition {
  label: string
  description: string
  icon: string
  cost: number
}

export const TECHNIQUES: Record<TechniqueKey, TechniqueDefinition> = {
  frappe_puissante: { label: 'Frappe puissante', description: '+1d4 dégâts bonus',            icon: 'mdi-axe',           cost: 1 },
  cri_de_guerre:    { label: 'Cri de guerre',    description: 'Alliés +1 attaque ce tour',    icon: 'mdi-bullhorn',      cost: 1 },
  premiers_secours: { label: 'Premiers secours', description: 'Soigne 1d4 PV (hors combat)',  icon: 'mdi-medical-bag',   cost: 1 },
  intimidation:     { label: 'Intimidation',     description: 'Ennemi ciblé −2 attaque',      icon: 'mdi-account-alert', cost: 1 },
  esquive:          { label: 'Esquive',          description: '+2 défense ce tour',            icon: 'mdi-run-fast',      cost: 2 },
  riposte:          { label: 'Riposte',          description: 'Contre-attaque 1d6 si raté',   icon: 'mdi-sword-cross',   cost: 2 },
  tir_precis:       { label: 'Tir précis',       description: 'Ignore 3 pts de défense',      icon: 'mdi-target-arrow',  cost: 2 },
  parade:           { label: 'Parade',           description: 'Annule une attaque reçue',     icon: 'mdi-shield-sword',  cost: 3 },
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
    pvMax: 20, pvCurrent: 20,
    manaMax: 10, manaCurrent: 10,
    defense: 10,
    weapon: null, armor: null, talent: null,
    spells: [],
    techniques: [null, null, null],
    magicEnabled: false,
    statPool: 6,
  }
}

export function parseSheet(sheetData: string | null | undefined): SimpleJdrSheet {
  if (!sheetData) return defaultSheet()
  try {
    const parsed = JSON.parse(sheetData) as Partial<SimpleJdrSheet>
    const merged = { ...defaultSheet(), ...parsed }
    if (!Array.isArray(merged.techniques)) merged.techniques = [null, null, null]
    while (merged.techniques.length < 3) merged.techniques.push(null)
    if (!Array.isArray(merged.spells)) merged.spells = []
    // Migrate old characters created before the rebalance
    if (merged.pvMax <= 10) {
      merged.pvMax = 20 + merged.force * 2
      merged.pvCurrent = merged.pvMax
    }
    if (merged.manaMax < 10) {
      merged.manaMax = 10
      merged.manaCurrent = 10
    }
    return merged
  } catch {
    return defaultSheet()
  }
}
