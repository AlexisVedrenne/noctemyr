// Game data of the System Reference Document 5.2.1 (CC-BY-4.0, Wizards of the Coast LLC; attribution in
// rules.*.md and NOTICE.md). Names and texts are in i18n.ts; here only keys and numbers.
// Server mirror: GameSystems/Srd5e/ (Srd5eTables.cs: hit dice, armors, weapons; Srd5eSheet.cs: unarmored defense, dwarf toughness).

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
export type Ability = (typeof ABILITIES)[number]

/** The 18 skills and their ability (Playing the Game, "Skills" table). */
export const SKILLS = {
  acrobatics: 'dex', animalHandling: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int',
  insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int', sleightOfHand: 'dex', stealth: 'dex', survival: 'wis',
} as const satisfies Record<string, Ability>
export type Skill = keyof typeof SKILLS
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[]

export type CasterKind = 'full' | 'half' | 'pact'

export interface ClassData {
  hitDie: number
  saves: [Ability, Ability]
  /** Skill proficiencies to choose at level 1: how many, among which (null = any skill). */
  skillChoices: { count: number; from: Skill[] | null }
  caster: CasterKind | null
  spellAbility: Ability | null
  /** Weapon proficiencies: Simple always; Martial all, those with the Light property (Monk), with Finesse or Light (Rogue), or none. */
  martial: 'all' | 'light' | 'finesseOrLight' | null
  /** Armor training (Core traits tables) and Shields. */
  armor: ArmorCategory[]
  shields: boolean
  /** Weapon Mastery: kinds of weapons by class level 1..20 (null = no such feature); Barbarian: Melee weapons only. */
  masteries: number[] | null
}

/** Weapon Mastery column of the Barbarian, Fighter tables; Paladin, Ranger, Rogue: two kinds. */
const M_BARBARIAN = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]
const M_FIGHTER = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6]
const M_TWO = Array<number>(20).fill(2)

/** The 12 classes (Core traits tables). */
export const CLASSES = {
  barbarian: { hitDie: 12, saves: ['str', 'con'], skillChoices: { count: 2, from: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'] }, caster: null, spellAbility: null, martial: 'all', armor: ['light', 'medium'], shields: true, masteries: M_BARBARIAN },
  bard: { hitDie: 8, saves: ['dex', 'cha'], skillChoices: { count: 3, from: null }, caster: 'full', spellAbility: 'cha', martial: null, armor: ['light'], shields: false, masteries: null },
  cleric: { hitDie: 8, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['history', 'insight', 'medicine', 'persuasion', 'religion'] }, caster: 'full', spellAbility: 'wis', martial: null, armor: ['light', 'medium'], shields: true, masteries: null },
  druid: { hitDie: 8, saves: ['int', 'wis'], skillChoices: { count: 2, from: ['animalHandling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'] }, caster: 'full', spellAbility: 'wis', martial: null, armor: ['light'], shields: true, masteries: null },
  fighter: { hitDie: 10, saves: ['str', 'con'], skillChoices: { count: 2, from: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'persuasion', 'perception', 'survival'] }, caster: null, spellAbility: null, martial: 'all', armor: ['light', 'medium', 'heavy'], shields: true, masteries: M_FIGHTER },
  monk: { hitDie: 8, saves: ['str', 'dex'], skillChoices: { count: 2, from: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'] }, caster: null, spellAbility: null, martial: 'light', armor: [], shields: false, masteries: null },
  paladin: { hitDie: 10, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] }, caster: 'half', spellAbility: 'cha', martial: 'all', armor: ['light', 'medium', 'heavy'], shields: true, masteries: M_TWO },
  ranger: { hitDie: 10, saves: ['str', 'dex'], skillChoices: { count: 3, from: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'] }, caster: 'half', spellAbility: 'wis', martial: 'all', armor: ['light', 'medium'], shields: true, masteries: M_TWO },
  rogue: { hitDie: 8, saves: ['dex', 'int'], skillChoices: { count: 4, from: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'persuasion', 'sleightOfHand', 'stealth'] }, caster: null, spellAbility: null, martial: 'finesseOrLight', armor: ['light'], shields: false, masteries: M_TWO },
  sorcerer: { hitDie: 6, saves: ['con', 'cha'], skillChoices: { count: 2, from: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'] }, caster: 'full', spellAbility: 'cha', martial: null, armor: [], shields: false, masteries: null },
  warlock: { hitDie: 8, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'] }, caster: 'pact', spellAbility: 'cha', martial: null, armor: ['light'], shields: false, masteries: null },
  wizard: { hitDie: 6, saves: ['int', 'wis'], skillChoices: { count: 2, from: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'] }, caster: 'full', spellAbility: 'int', martial: null, armor: [], shields: false, masteries: null },
} as const satisfies Record<string, ClassData>
export type ClassKey = keyof typeof CLASSES
export const CLASS_KEYS = Object.keys(CLASSES) as ClassKey[]

export interface SpeciesData {
  sizes: ('small' | 'medium')[]
  /** Feet. */
  speed: number
  /** Feet, 0 = none. */
  darkvision: number
}

/** The 9 species (Character Origins, "Species Descriptions"). */
export const SPECIES = {
  dragonborn: { sizes: ['medium'], speed: 30, darkvision: 60 },
  dwarf: { sizes: ['medium'], speed: 30, darkvision: 120 },
  elf: { sizes: ['medium'], speed: 30, darkvision: 60 },
  gnome: { sizes: ['small'], speed: 30, darkvision: 60 },
  goliath: { sizes: ['medium'], speed: 35, darkvision: 0 },
  halfling: { sizes: ['small'], speed: 30, darkvision: 0 },
  human: { sizes: ['medium', 'small'], speed: 30, darkvision: 0 },
  orc: { sizes: ['medium'], speed: 30, darkvision: 120 },
  tiefling: { sizes: ['medium', 'small'], speed: 30, darkvision: 60 },
} as const satisfies Record<string, SpeciesData>
export type SpeciesKey = keyof typeof SPECIES
export const SPECIES_KEYS = Object.keys(SPECIES) as SpeciesKey[]

export interface BackgroundData {
  abilities: [Ability, Ability, Ability]
  skills: [Skill, Skill]
  feat: 'magicInitiateCleric' | 'magicInitiateWizard' | 'alert' | 'savageAttacker'
  tool: 'calligrapher' | 'thieves' | 'gamingSet'
}

/** The 4 backgrounds (Character Origins, "Background Descriptions"). */
export const BACKGROUNDS = {
  acolyte: { abilities: ['int', 'wis', 'cha'], skills: ['insight', 'religion'], feat: 'magicInitiateCleric', tool: 'calligrapher' },
  criminal: { abilities: ['dex', 'con', 'int'], skills: ['sleightOfHand', 'stealth'], feat: 'alert', tool: 'thieves' },
  sage: { abilities: ['con', 'int', 'wis'], skills: ['arcana', 'history'], feat: 'magicInitiateWizard', tool: 'calligrapher' },
  soldier: { abilities: ['str', 'dex', 'con'], skills: ['athletics', 'intimidation'], feat: 'savageAttacker', tool: 'gamingSet' },
} as const satisfies Record<string, BackgroundData>
export type BackgroundKey = keyof typeof BACKGROUNDS
export const BACKGROUND_KEYS = Object.keys(BACKGROUNDS) as BackgroundKey[]

/** Spell slots per spell level 1..9 of a full caster, by class level (Bard, Cleric, Druid, Sorcerer, Wizard tables). */
export const FULL_CASTER_SLOTS: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
]

/** Spell slots of a half caster (Paladin and Ranger tables: slots from level 1). */
export const HALF_CASTER_SLOTS: number[][] = [
  [2], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2],
  [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2],
]

/** Warlock Pact Magic: number of slots and their level, by Warlock level (they come back on a Short Rest). */
export const PACT_SLOTS: { count: number; level: number }[] = [
  { count: 1, level: 1 }, { count: 2, level: 1 }, { count: 2, level: 2 }, { count: 2, level: 2 }, { count: 2, level: 3 },
  { count: 2, level: 3 }, { count: 2, level: 4 }, { count: 2, level: 4 }, { count: 2, level: 5 }, { count: 2, level: 5 },
  { count: 3, level: 5 }, { count: 3, level: 5 }, { count: 3, level: 5 }, { count: 3, level: 5 }, { count: 3, level: 5 },
  { count: 3, level: 5 }, { count: 4, level: 5 }, { count: 4, level: 5 }, { count: 4, level: 5 }, { count: 4, level: 5 },
]

/** Experience Points needed for each level 1..20 (Character Advancement table). */
export const XP_FOR_LEVEL = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
]

// ── Equipment (Equipment, "Weapons" and "Armor" tables) ────────────────────

export type ArmorCategory = 'light' | 'medium' | 'heavy'
export type WeaponProperty = 'ammunition' | 'finesse' | 'heavy' | 'light' | 'loading' | 'reach' | 'thrown' | 'twoHanded' | 'versatile'
export type Mastery = 'cleave' | 'graze' | 'nick' | 'push' | 'sap' | 'slow' | 'topple' | 'vex'
export type DamageType = 'bludgeoning' | 'piercing' | 'slashing'
export type Coin = 'cp' | 'sp' | 'gp'

export interface WeaponData {
  martial: boolean
  ranged: boolean
  /** "1d8", or "1" (Blowgun: no die). */
  damage: string
  type: DamageType
  props: WeaponProperty[]
  /** Two-handed damage of a Versatile weapon. */
  versatile?: string
  /** Normal / long range in feet (Ammunition or Thrown). */
  range?: [number, number]
  ammo?: 'arrow' | 'bolt' | 'slingBullet' | 'firearmBullet' | 'needle'
  /** Lance: Two-Handed unless mounted. */
  unlessMounted?: boolean
  mastery: Mastery
  /** Pounds (0 = no weight given). */
  weight: number
  cost: [number, Coin]
}

const W = (martial: boolean, ranged: boolean, damage: string, type: DamageType, props: WeaponProperty[], mastery: Mastery, weight: number, cost: [number, Coin], extra: Partial<WeaponData> = {}): WeaponData =>
  ({ martial, ranged, damage, type, props, mastery, weight, cost, ...extra })

/** The 38 weapons of the SRD 5.2.1, in the order of its table. */
export const WEAPONS = {
  // Simple Melee
  club: W(false, false, '1d4', 'bludgeoning', ['light'], 'slow', 2, [1, 'sp']),
  dagger: W(false, false, '1d4', 'piercing', ['finesse', 'light', 'thrown'], 'nick', 1, [2, 'gp'], { range: [20, 60] }),
  greatclub: W(false, false, '1d8', 'bludgeoning', ['twoHanded'], 'push', 10, [2, 'sp']),
  handaxe: W(false, false, '1d6', 'slashing', ['light', 'thrown'], 'vex', 2, [5, 'gp'], { range: [20, 60] }),
  javelin: W(false, false, '1d6', 'piercing', ['thrown'], 'slow', 2, [5, 'sp'], { range: [30, 120] }),
  lightHammer: W(false, false, '1d4', 'bludgeoning', ['light', 'thrown'], 'nick', 2, [2, 'gp'], { range: [20, 60] }),
  mace: W(false, false, '1d6', 'bludgeoning', [], 'sap', 4, [5, 'gp']),
  quarterstaff: W(false, false, '1d6', 'bludgeoning', ['versatile'], 'topple', 4, [2, 'sp'], { versatile: '1d8' }),
  sickle: W(false, false, '1d4', 'slashing', ['light'], 'nick', 2, [1, 'gp']),
  spear: W(false, false, '1d6', 'piercing', ['thrown', 'versatile'], 'sap', 3, [1, 'gp'], { range: [20, 60], versatile: '1d8' }),
  // Simple Ranged
  dart: W(false, true, '1d4', 'piercing', ['finesse', 'thrown'], 'vex', 0.25, [5, 'cp'], { range: [20, 60] }),
  lightCrossbow: W(false, true, '1d8', 'piercing', ['ammunition', 'loading', 'twoHanded'], 'slow', 5, [25, 'gp'], { range: [80, 320], ammo: 'bolt' }),
  shortbow: W(false, true, '1d6', 'piercing', ['ammunition', 'twoHanded'], 'vex', 2, [25, 'gp'], { range: [80, 320], ammo: 'arrow' }),
  sling: W(false, true, '1d4', 'bludgeoning', ['ammunition'], 'slow', 0, [1, 'sp'], { range: [30, 120], ammo: 'slingBullet' }),
  // Martial Melee
  battleaxe: W(true, false, '1d8', 'slashing', ['versatile'], 'topple', 4, [10, 'gp'], { versatile: '1d10' }),
  flail: W(true, false, '1d8', 'bludgeoning', [], 'sap', 2, [10, 'gp']),
  glaive: W(true, false, '1d10', 'slashing', ['heavy', 'reach', 'twoHanded'], 'graze', 6, [20, 'gp']),
  greataxe: W(true, false, '1d12', 'slashing', ['heavy', 'twoHanded'], 'cleave', 7, [30, 'gp']),
  greatsword: W(true, false, '2d6', 'slashing', ['heavy', 'twoHanded'], 'graze', 6, [50, 'gp']),
  halberd: W(true, false, '1d10', 'slashing', ['heavy', 'reach', 'twoHanded'], 'cleave', 6, [20, 'gp']),
  lance: W(true, false, '1d10', 'piercing', ['heavy', 'reach', 'twoHanded'], 'topple', 6, [10, 'gp'], { unlessMounted: true }),
  longsword: W(true, false, '1d8', 'slashing', ['versatile'], 'sap', 3, [15, 'gp'], { versatile: '1d10' }),
  maul: W(true, false, '2d6', 'bludgeoning', ['heavy', 'twoHanded'], 'topple', 10, [10, 'gp']),
  morningstar: W(true, false, '1d8', 'piercing', [], 'sap', 4, [15, 'gp']),
  pike: W(true, false, '1d10', 'piercing', ['heavy', 'reach', 'twoHanded'], 'push', 18, [5, 'gp']),
  rapier: W(true, false, '1d8', 'piercing', ['finesse'], 'vex', 2, [25, 'gp']),
  scimitar: W(true, false, '1d6', 'slashing', ['finesse', 'light'], 'nick', 3, [25, 'gp']),
  shortsword: W(true, false, '1d6', 'piercing', ['finesse', 'light'], 'vex', 2, [10, 'gp']),
  trident: W(true, false, '1d8', 'piercing', ['thrown', 'versatile'], 'topple', 4, [5, 'gp'], { range: [20, 60], versatile: '1d10' }),
  warhammer: W(true, false, '1d8', 'bludgeoning', ['versatile'], 'push', 5, [15, 'gp'], { versatile: '1d10' }),
  warPick: W(true, false, '1d8', 'piercing', ['versatile'], 'sap', 2, [5, 'gp'], { versatile: '1d10' }),
  whip: W(true, false, '1d4', 'slashing', ['finesse', 'reach'], 'slow', 3, [2, 'gp']),
  // Martial Ranged
  blowgun: W(true, true, '1', 'piercing', ['ammunition', 'loading'], 'vex', 1, [10, 'gp'], { range: [25, 100], ammo: 'needle' }),
  handCrossbow: W(true, true, '1d6', 'piercing', ['ammunition', 'light', 'loading'], 'vex', 3, [75, 'gp'], { range: [30, 120], ammo: 'bolt' }),
  heavyCrossbow: W(true, true, '1d10', 'piercing', ['ammunition', 'heavy', 'loading', 'twoHanded'], 'push', 18, [50, 'gp'], { range: [100, 400], ammo: 'bolt' }),
  longbow: W(true, true, '1d8', 'piercing', ['ammunition', 'heavy', 'twoHanded'], 'slow', 2, [50, 'gp'], { range: [150, 600], ammo: 'arrow' }),
  musket: W(true, true, '1d12', 'piercing', ['ammunition', 'loading', 'twoHanded'], 'slow', 10, [500, 'gp'], { range: [40, 120], ammo: 'firearmBullet' }),
  pistol: W(true, true, '1d10', 'piercing', ['ammunition', 'loading'], 'vex', 3, [250, 'gp'], { range: [30, 90], ammo: 'firearmBullet' }),
} as const satisfies Record<string, WeaponData>
export type WeaponKey = keyof typeof WEAPONS
export const WEAPON_KEYS = Object.keys(WEAPONS) as WeaponKey[]

export interface ArmorData {
  category: ArmorCategory
  /** Base AC: + Dex modifier (Light), + Dex modifier up to 2 (Medium), nothing (Heavy). */
  base: number
  /** Strength score needed, else Speed −10 feet. */
  str: number | null
  /** Disadvantage on Dexterity (Stealth) checks. */
  stealthDis: boolean
  weight: number
  cost: [number, Coin]
}

/** The 12 armors of the SRD 5.2.1. */
export const ARMORS = {
  padded: { category: 'light', base: 11, str: null, stealthDis: true, weight: 8, cost: [5, 'gp'] },
  leather: { category: 'light', base: 11, str: null, stealthDis: false, weight: 10, cost: [10, 'gp'] },
  studdedLeather: { category: 'light', base: 12, str: null, stealthDis: false, weight: 13, cost: [45, 'gp'] },
  hide: { category: 'medium', base: 12, str: null, stealthDis: false, weight: 12, cost: [10, 'gp'] },
  chainShirt: { category: 'medium', base: 13, str: null, stealthDis: false, weight: 20, cost: [50, 'gp'] },
  scaleMail: { category: 'medium', base: 14, str: null, stealthDis: true, weight: 45, cost: [50, 'gp'] },
  breastplate: { category: 'medium', base: 14, str: null, stealthDis: false, weight: 20, cost: [400, 'gp'] },
  halfPlate: { category: 'medium', base: 15, str: null, stealthDis: true, weight: 40, cost: [750, 'gp'] },
  ringMail: { category: 'heavy', base: 14, str: null, stealthDis: true, weight: 40, cost: [30, 'gp'] },
  chainMail: { category: 'heavy', base: 16, str: 13, stealthDis: true, weight: 55, cost: [75, 'gp'] },
  splint: { category: 'heavy', base: 17, str: 15, stealthDis: true, weight: 60, cost: [200, 'gp'] },
  plate: { category: 'heavy', base: 18, str: 15, stealthDis: true, weight: 65, cost: [1500, 'gp'] },
} as const satisfies Record<string, ArmorData>
export type ArmorKey = keyof typeof ARMORS
export const ARMOR_KEYS = Object.keys(ARMORS) as ArmorKey[]

/** Shield: +2 AC with training, 6 lb, 10 GP. */
export const SHIELD = { ac: 2, weight: 6, cost: [10, 'gp'] as [number, Coin] }
