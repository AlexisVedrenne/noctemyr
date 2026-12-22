// Game data of the System Reference Document 5.2.1 (CC-BY-4.0, Wizards of the Coast LLC; attribution in
// rules.*.md and NOTICE.md). Names and texts are in i18n.ts; here only keys and numbers.
// Server mirror: GameSystems/Srd5eGameSystem.cs (hit dice, unarmored defense, dwarf toughness).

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
}

/** The 12 classes (Core traits tables). */
export const CLASSES = {
  barbarian: { hitDie: 12, saves: ['str', 'con'], skillChoices: { count: 2, from: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'] }, caster: null, spellAbility: null },
  bard: { hitDie: 8, saves: ['dex', 'cha'], skillChoices: { count: 3, from: null }, caster: 'full', spellAbility: 'cha' },
  cleric: { hitDie: 8, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['history', 'insight', 'medicine', 'persuasion', 'religion'] }, caster: 'full', spellAbility: 'wis' },
  druid: { hitDie: 8, saves: ['int', 'wis'], skillChoices: { count: 2, from: ['animalHandling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'] }, caster: 'full', spellAbility: 'wis' },
  fighter: { hitDie: 10, saves: ['str', 'con'], skillChoices: { count: 2, from: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'persuasion', 'perception', 'survival'] }, caster: null, spellAbility: null },
  monk: { hitDie: 8, saves: ['str', 'dex'], skillChoices: { count: 2, from: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'] }, caster: null, spellAbility: null },
  paladin: { hitDie: 10, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] }, caster: 'half', spellAbility: 'cha' },
  ranger: { hitDie: 10, saves: ['str', 'dex'], skillChoices: { count: 3, from: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'] }, caster: 'half', spellAbility: 'wis' },
  rogue: { hitDie: 8, saves: ['dex', 'int'], skillChoices: { count: 4, from: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'persuasion', 'sleightOfHand', 'stealth'] }, caster: null, spellAbility: null },
  sorcerer: { hitDie: 6, saves: ['con', 'cha'], skillChoices: { count: 2, from: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'] }, caster: 'full', spellAbility: 'cha' },
  warlock: { hitDie: 8, saves: ['wis', 'cha'], skillChoices: { count: 2, from: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'] }, caster: 'pact', spellAbility: 'cha' },
  wizard: { hitDie: 6, saves: ['int', 'wis'], skillChoices: { count: 2, from: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'] }, caster: 'full', spellAbility: 'int' },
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
