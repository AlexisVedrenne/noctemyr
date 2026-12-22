// ─── Stats ────────────────────────────────────────────────────────────────────

export type StatKey = 'muscle' | 'instinct' | 'debrouille' | 'gueule' | 'cran'

export const STAT_ICONS: Record<StatKey, string> = {
  muscle:     'mdi-arm-flex',
  instinct:   'mdi-eye-arrow-right',
  debrouille: 'mdi-wrench',
  gueule:     'mdi-account-voice',
  cran:       'mdi-shield-half-full',
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export type MutationKey =
  | 'peau-squameuse'
  | 'membres-surdeveloppes'
  | 'sens-amplifies'
  | 'metabolisme-rapide'
  | 'regeneration'
  | 'toxicite'

// Names, upsides and downsides: see i18n.ts (mutationDefs.<key>).
export interface MutationDefinition {
  icon:   string
  color:  string
  roll:   number  // résultat d6 correspondant
}

export const MUTATIONS: Record<MutationKey, MutationDefinition> = {
  'peau-squameuse':        { icon: 'mdi-turtle',              color: '#78909c', roll: 1 },
  'membres-surdeveloppes': { icon: 'mdi-arm-flex-outline',    color: '#ef5350', roll: 2 },
  'sens-amplifies':        { icon: 'mdi-ear-hearing',         color: '#ab47bc', roll: 3 },
  'metabolisme-rapide':    { icon: 'mdi-lightning-bolt',      color: '#ffa726', roll: 4 },
  'regeneration':          { icon: 'mdi-heart-pulse',         color: '#66bb6a', roll: 5 },
  'toxicite':              { icon: 'mdi-biohazard',           color: '#26a69a', roll: 6 },
}

export const MUTATIONS_BY_ROLL: Record<number, MutationKey> = {
  1: 'peau-squameuse',
  2: 'membres-surdeveloppes',
  3: 'sens-amplifies',
  4: 'metabolisme-rapide',
  5: 'regeneration',
  6: 'toxicite',
}

// ─── Techniques de survie ──────────────────────────────────────────────────────

export type TechniqueKey =
  | 'sens-des-rodeurs'
  | 'chirurgie-de-fortune'
  | 'negociateur'
  | 'tireur-econome'
  | 'dos-au-mur'
  | 'recuperateur'
  | 'estomac-dacier'
  | 'radar-humain'

// Names and descriptions: see i18n.ts (techniqueDefs.<key>).
export interface TechniqueDefinition {
  icon:        string
}

export const TECHNIQUES: Record<TechniqueKey, TechniqueDefinition> = {
  'sens-des-rodeurs':    { icon: 'mdi-eye-circle-outline' },
  'chirurgie-de-fortune':{ icon: 'mdi-needle' },
  'negociateur':         { icon: 'mdi-handshake' },
  'tireur-econome':      { icon: 'mdi-bullet' },
  'dos-au-mur':          { icon: 'mdi-shield-sword' },
  'recuperateur':        { icon: 'mdi-magnify' },
  'estomac-dacier':      { icon: 'mdi-stomach' },
  'radar-humain':        { icon: 'mdi-radar' },
}

// ─── Armes ────────────────────────────────────────────────────────────────────

export type WeaponType = 'melee' | 'ranged' | 'explosive'

export interface LesCendresWeapon {
  id:      string
  name:    string
  type:    WeaponType
  damage:  string
  ammo:    number
  ammoMax: number
}

// Weapon names are free text on the sheet; a preset's name (i18n.ts presets.<key>) is written
// in the language of who adds the weapon.
export const WEAPON_PRESETS: Array<{ key: string; type: WeaponType; damage: string; ammoMax: number }> = [
  { key: 'unarmed',   type: 'melee',     damage: '1d4',  ammoMax: 0 },
  { key: 'makeshift', type: 'melee',     damage: '1d6',  ammoMax: 0 },
  { key: 'knife',     type: 'melee',     damage: '1d8',  ammoMax: 0 },
  { key: 'pistol',    type: 'ranged',    damage: '1d10', ammoMax: 12 },
  { key: 'rifle',     type: 'ranged',    damage: '2d6',  ammoMax: 8 },
  { key: 'bow',       type: 'ranged',    damage: '1d8',  ammoMax: 10 },
  { key: 'molotov',   type: 'explosive', damage: '2d8',  ammoMax: 3 },
]

// ─── Ingrédients de crafting ───────────────────────────────────────────────────

export interface LesCendresIngredients {
  ferraille:    number
  tissu:        number
  chimique:     number
  electronique: number
}

export const INGREDIENT_ICONS: Record<keyof LesCendresIngredients, string> = {
  ferraille:    'mdi-nail',
  tissu:        'mdi-tshirt-crew',
  chimique:     'mdi-flask',
  electronique: 'mdi-chip',
}

// ─── Fiche complète ────────────────────────────────────────────────────────────

export interface LesCendresSheet {
  // Stats (modificateurs −1 à +3)
  muscle:       number
  instinct:     number
  debrouille:   number
  gueule:       number
  cran:         number

  // Dérivés (calculés par le backend)
  pvMax:        number
  pvCurrent:    number
  defense:      number
  chargeMax:    number
  armorBonus:   number

  // Ressources de survie
  eau:          number
  nourriture:   number
  medecine:     number

  // Jauges
  fatigue:      number
  radiation:    number

  // Crafting
  ingredients:  LesCendresIngredients

  // Équipement
  weapons:      LesCendresWeapon[]

  // Progression
  mutations:    MutationKey[]
  techniques:   TechniqueKey[]

  // Meta
  statPool:     number
  notes:        string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function defaultSheet(): LesCendresSheet {
  return {
    muscle: 0, instinct: 0, debrouille: 0, gueule: 0, cran: 0,
    pvMax: 12, pvCurrent: 12,
    defense: 8, chargeMax: 9, armorBonus: 0,
    eau: 3, nourriture: 3, medecine: 1,
    fatigue: 0, radiation: 0,
    ingredients: { ferraille: 0, tissu: 0, chimique: 0, electronique: 0 },
    weapons: [],
    mutations: [],
    techniques: [],
    statPool: 5,
    notes: '',
  }
}

export function parseSheet(sheetData: string | null | undefined): LesCendresSheet {
  if (!sheetData) return defaultSheet()
  try {
    const parsed = JSON.parse(sheetData) as Partial<LesCendresSheet>
    const merged: LesCendresSheet = { ...defaultSheet(), ...parsed }
    if (!merged.ingredients || typeof merged.ingredients !== 'object')
      merged.ingredients = { ferraille: 0, tissu: 0, chimique: 0, electronique: 0 }
    if (!Array.isArray(merged.weapons))   merged.weapons   = []
    if (!Array.isArray(merged.mutations)) merged.mutations = []
    if (!Array.isArray(merged.techniques))merged.techniques= []
    return merged
  } catch {
    return defaultSheet()
  }
}

// ─── Fatigue ──────────────────────────────────────────────────────────────────

/** `key` = i18n.ts fatigueLevel.<key>. */
export function fatigueThreshold(fatigue: number): { key: 'collapse' | 'exhausted' | 'tired'; color: string } | null {
  if (fatigue >= 9) return { key: 'collapse', color: '#f44336' }
  if (fatigue >= 6) return { key: 'exhausted', color: '#ff7043' }
  if (fatigue >= 3) return { key: 'tired', color: '#ffa726' }
  return null
}

// ─── Radiation ────────────────────────────────────────────────────────────────

export function nextMutationThreshold(radiation: number): number {
  if (radiation < 5)  return 5
  if (radiation < 10) return 10
  if (radiation < 15) return 15
  return 20
}

export function radiationColor(radiation: number): string {
  if (radiation >= 15) return '#f44336'
  if (radiation >= 10) return '#ff7043'
  if (radiation >= 5)  return '#ffa726'
  return '#66bb6a'
}
