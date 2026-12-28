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

// Names, descriptions and effects are texts: see i18n.ts (weapons.<key>, spells.<key>.label...).
export const WEAPONS: Record<WeaponKey, { dice: string; requires?: Partial<Record<StatKey, number>> }> = {
  dague:        { dice: '1d4' },
  epee:         { dice: '1d6', requires: { force: 1 } },
  hache_lourde: { dice: '1d8', requires: { force: 3 } },
  arc:          { dice: '1d6', requires: { agilite: 1 } },
}

export const ARMORS: Record<ArmorKey, { defBonus: number; agiPenalty: number; requires?: Partial<Record<StatKey, number>> }> = {
  legere:  { defBonus: 1, agiPenalty: 0,  requires: { force: 1 } },
  moyenne: { defBonus: 2, agiPenalty: -1, requires: { force: 2 } },
  lourde:  { defBonus: 3, agiPenalty: -2, requires: { force: 3 } },
}

export const TALENT_KEYS: TalentKey[] = ['berserker', 'tireur', 'mage_ne', 'agile']

/** Rage of the Berserker: this much more damage, standing with less than half of its hit points. */
export const RAGE_DAMAGE = 2
export function isRaging(sheet: SimpleJdrSheet): boolean {
  return sheet.talent === 'berserker' && sheet.pvCurrent > 0 && sheet.pvCurrent * 2 < sheet.pvMax
}

export interface SpellDefinition {
  cost: number
  tier: SpellTier
}

export const SPELLS: Record<SpellKey, SpellDefinition> = {
  // Tier 1 = 1 mana, tier 2 = 2, tier 3 = 3
  projectile_magique: { cost: 1, tier: 1 },
  givre:              { cost: 1, tier: 1 },
  eclair:             { cost: 1, tier: 1 },
  soin:               { cost: 2, tier: 2 },
  bouclier:           { cost: 2, tier: 2 },
  lien_mystique:      { cost: 2, tier: 2 },
  explosion:          { cost: 3, tier: 3 },
  tempete:            { cost: 3, tier: 3 },
  resurrection:       { cost: 3, tier: 3 },
}

export interface TechniqueDefinition {
  icon: string
  cost: number
}

export const TECHNIQUES: Record<TechniqueKey, TechniqueDefinition> = {
  frappe_puissante: { icon: 'mdi-axe',           cost: 1 },
  cri_de_guerre:    { icon: 'mdi-bullhorn',      cost: 1 },
  premiers_secours: { icon: 'mdi-medical-bag',   cost: 1 },
  intimidation:     { icon: 'mdi-account-alert', cost: 1 },
  esquive:          { icon: 'mdi-run-fast',      cost: 2 },
  riposte:          { icon: 'mdi-sword-cross',   cost: 2 },
  tir_precis:       { icon: 'mdi-target-arrow',  cost: 2 },
  parade:           { icon: 'mdi-shield-sword',  cost: 3 },
}

export const STAT_KEYS: StatKey[] = ['force', 'agilite', 'esprit', 'social']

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
