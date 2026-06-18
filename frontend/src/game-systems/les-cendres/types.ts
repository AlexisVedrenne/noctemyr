// ─── Stats ────────────────────────────────────────────────────────────────────

export type StatKey = 'muscle' | 'instinct' | 'debrouille' | 'gueule' | 'cran'

export const STAT_LABELS: Record<StatKey, string> = {
  muscle:     'Muscle',
  instinct:   'Instinct',
  debrouille: 'Débrouille',
  gueule:     'Gueule',
  cran:       'Cran',
}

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

export interface MutationDefinition {
  label:  string
  icon:   string
  color:  string
  bonus:  string
  malus:  string
  roll:   number  // résultat d6 correspondant
}

export const MUTATIONS: Record<MutationKey, MutationDefinition> = {
  'peau-squameuse':        { label: 'Peau squameuse',        icon: 'mdi-turtle',              color: '#78909c', roll: 1, bonus: 'Armure naturelle +1 Défense',              malus: '−1 permanent à Gueule' },
  'membres-surdeveloppes': { label: 'Membres surdéveloppés', icon: 'mdi-arm-flex-outline',    color: '#ef5350', roll: 2, bonus: '+1 permanent à Muscle',                  malus: '−1 permanent à Instinct' },
  'sens-amplifies':        { label: 'Sens amplifiés',        icon: 'mdi-ear-hearing',         color: '#ab47bc', roll: 3, bonus: 'Détecte présences à 50m (jet Instinct)', malus: 'Désavantage en lumière vive' },
  'metabolisme-rapide':    { label: 'Métabolisme rapide',    icon: 'mdi-lightning-bolt',      color: '#ffa726', roll: 4, bonus: '+6 PV max',                              malus: 'Consomme 2× Nourriture/jour' },
  'regeneration':          { label: 'Régénération',          icon: 'mdi-heart-pulse',         color: '#66bb6a', roll: 5, bonus: '+1 PV/heure de repos',                  malus: 'Chaque mutation réduit Gueule de 1 supplémentaire' },
  'toxicite':              { label: 'Toxicité',              icon: 'mdi-biohazard',           color: '#26a69a', roll: 6, bonus: 'Immunisé poisons/maladies, +1 dégâts mains nues', malus: 'Armes de mêlée s\'usent 2× plus vite' },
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

export interface TechniqueDefinition {
  label:       string
  icon:        string
  description: string
}

export const TECHNIQUES: Record<TechniqueKey, TechniqueDefinition> = {
  'sens-des-rodeurs':    { label: 'Sens des rôdeurs',    icon: 'mdi-eye-circle-outline',  description: 'Une fois/scène : demande au MJ si la zone est surveillée ou dangereuse.' },
  'chirurgie-de-fortune':{ label: 'Chirurgie de fortune',icon: 'mdi-needle',              description: 'Utilise une charge de médecine → soigne le maximum possible sans jet.' },
  'negociateur':         { label: 'Négociateur',         icon: 'mdi-handshake',           description: 'Sur 7–9 en troc, le coût ne peut jamais être une perte de ressources.' },
  'tireur-econome':      { label: 'Tireur économe',      icon: 'mdi-bullet',              description: 'Sur 10+ avec une arme à distance, ne consomme pas de munition.' },
  'dos-au-mur':          { label: 'Dos au mur',          icon: 'mdi-shield-sword',        description: 'Quand PV ≤ 25% du max, +2 à tous les jets de combat.' },
  'recuperateur':        { label: 'Récupérateur',        icon: 'mdi-magnify',             description: 'En fouillant un lieu, trouve toujours au moins 1 ingrédient même sur 6−.' },
  'estomac-dacier':      { label: "Estomac d'acier",     icon: 'mdi-stomach',             description: 'Consomme 0,5 Eau et 0,5 Nourriture par jour (arrondi tous les 2 jours).' },
  'radar-humain':        { label: 'Radar humain',        icon: 'mdi-radar',               description: 'Immunisé à la surprise — toujours droit à un jet d\'Instinct.' },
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

export const WEAPON_PRESETS: Array<{ name: string; type: WeaponType; damage: string; ammoMax: number }> = [
  { name: 'Mains nues',          type: 'melee',     damage: '1d4',  ammoMax: 0 },
  { name: 'Arme de fortune',     type: 'melee',     damage: '1d6',  ammoMax: 0 },
  { name: 'Couteau / Hache',     type: 'melee',     damage: '1d8',  ammoMax: 0 },
  { name: 'Pistolet',            type: 'ranged',    damage: '1d10', ammoMax: 12 },
  { name: 'Fusil / Shotgun',     type: 'ranged',    damage: '2d6',  ammoMax: 8 },
  { name: 'Arc',                 type: 'ranged',    damage: '1d8',  ammoMax: 10 },
  { name: 'Molotov',             type: 'explosive', damage: '2d8',  ammoMax: 3 },
]

// ─── Ingrédients de crafting ───────────────────────────────────────────────────

export interface LesCendresIngredients {
  ferraille:    number
  tissu:        number
  chimique:     number
  electronique: number
}

export const INGREDIENT_LABELS: Record<keyof LesCendresIngredients, string> = {
  ferraille:    'Ferraille',
  tissu:        'Tissu',
  chimique:     'Produits chimiques',
  electronique: 'Électronique',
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

export function fatigueThreshold(fatigue: number): { label: string; color: string } | null {
  if (fatigue >= 9) return { label: 'Effondrement imminent', color: '#f44336' }
  if (fatigue >= 6) return { label: 'Épuisé — sprint impossible', color: '#ff7043' }
  if (fatigue >= 3) return { label: 'Fatigué — désavantage Muscle/Instinct', color: '#ffa726' }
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
