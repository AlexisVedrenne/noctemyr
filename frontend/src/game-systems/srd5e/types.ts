import {
  ABILITIES, ARMOR_KEYS, BACKGROUND_KEYS, CLASSES, CLASS_KEYS, SKILL_KEYS, SPECIES, SPECIES_KEYS, WEAPONS, WEAPON_KEYS,
  type Ability, type ArmorKey, type BackgroundKey, type ClassKey, type Skill, type SpeciesKey, type WeaponKey,
} from './data'
import { computeAc, effectiveAbilities, initiativeValue, proficiencyBonus, pvMaxOf } from './rules'
import { FEAT_KEYS, SPECIES_OPTIONS, type FeatKey } from './progression'
import { spellOf } from './spells'
import { creatureOf } from './creatures'

export interface Srd5eAttack {
  id: string
  name: string
  /** Ability added to the attack roll and the damage; "spell" = the class's spellcasting ability. */
  ability: Ability | 'spell'
  proficient: boolean
  bonus: number
  /** Damage dice ("1d8", "2d6+1"). */
  damage: string
  damageType: string
  /** Add the ability modifier to the damage (yes for weapons; a cantrip says so in its text). */
  addModifier: boolean
}

/** A weapon of the SRD carried by the character (its attack is computed from the table). */
export interface Srd5eWeapon {
  id: string
  key: WeaponKey
  /** +1, +2 or +3 weapon (attack and damage). */
  magic: number
  /** How many (4 Handaxes, 8 Javelins). */
  qty: number
}

/** A feat taken (the background's is not stored: it follows the background). */
export interface Srd5eFeat {
  id: string
  key: FeatKey
  /** asi = Ability Score Improvement feature, epic = Epic Boon, species = Versatile (Human), class = Fighting Style. */
  source: 'asi' | 'epic' | 'species' | 'class'
  level: number
  /** Ability Score Increases it gave (already in the scores): ['str', 'str'], ['dex']. */
  abilities: Ability[]
}

export interface Srd5eFeature {
  id: string
  name: string
  text: string
  /** Uses per rest (0 = no counter). */
  usesMax: number
  used: number
  recharge: 'short' | 'long' | null
}

export interface Srd5eSheet {
  level: number
  xp: number
  classKey: ClassKey
  speciesKey: SpeciesKey
  backgroundKey: BackgroundKey
  /** The SRD subclass of the class (from level 3); false = another subclass, its features typed by hand. */
  subclass: boolean
  /** Option of the species: dragon, lineage, giant ancestry, legacy (null = not chosen yet). */
  speciesOption: string | null
  /** Size chosen when the species offers two (Human, Tiefling). */
  size: 'small' | 'medium'
  /** Scores with the level 20 features (Primal Champion, Body and Mind); the stored ones are in baseAbilities. */
  abilities: Record<Ability, number>
  baseAbilities: Record<Ability, number>
  feats: Srd5eFeat[]
  /** Choices of features: key of the feature ("bard.expertise@9" when repeated) → options picked. */
  choices: Record<string, string[]>
  /** Uses spent of the features and traits that have a counter (key = text key). */
  featureUses: Record<string, number>
  /** Rage active (Barbarian). */
  raging: boolean
  /** Made with the guided creation (or by hand: any sheet saved before it). */
  created: boolean
  /** Saving throws added on top of the class's two. */
  saveProfs: Ability[]
  /** 1 = proficiency, 2 = Expertise (the background's skills are proficient anyway). */
  skills: Partial<Record<Skill, number>>
  pvCurrent: number
  hpTemp: number
  hpMethod: 'fixed' | 'rolled'
  /** Hit Point Die rolls of levels 2..20 (when rolled). */
  hpRolls: number[]
  hpMaxBonus: number
  hitDiceSpent: number
  deathSuccesses: number
  deathFailures: number
  exhaustion: number
  inspiration: boolean
  /** 'unarmored' = computed (armor worn, else Unarmored Defense); 'manual' = a value typed on the sheet. */
  acMode: 'unarmored' | 'manual'
  acManual: number
  /** Armor worn (null = none). */
  armorKey: ArmorKey | null
  shield: boolean
  acBonus: number
  initiativeBonus: number
  speedBonus: number
  spellSlotsUsed: number[]
  pactSlotsUsed: number
  /** Cantrips known from the class list (spell keys). */
  cantrips: string[]
  /** Level 1+ spells prepared from the class lists (Wizard: from the spellbook). */
  prepared: string[]
  /** Wizard's spellbook (level 1+ spells). */
  spellbook: string[]
  /** Spell the character concentrates on (null = none). */
  concentration: { key: string; level: number } | null
  /** DC of the Constitution save asked after damage while concentrating (0 = none pending). */
  concentrationDc: number
  /** SRD creature of the sheet (stat block; null = a character built with a class). */
  monster: string | null
  /** Hit Points rolled for each new token of the creature (else the average). */
  rollHp: boolean
  /** Hit Point maximum rolled for this token (0 = the average). */
  hpRolled: number
  weapons: Srd5eWeapon[]
  /** Kinds of weapons whose mastery property the character uses (Weapon Mastery). */
  masteries: WeaponKey[]
  attacks: Srd5eAttack[]
  features: Srd5eFeature[]
  currency: { cp: number; sp: number; ep: number; gp: number; pp: number }
  languages: string
  training: string
  notes: string
  // Derived (computed by the server, recomputed here the same way)
  pvMax: number
  ac: number
  initiative: number
  proficiencyBonus: number
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback)
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const pick = <T extends string>(v: unknown, keys: readonly T[], fallback: T): T => (keys.includes(v as T) ? (v as T) : fallback)

/**
 * A sheet as stored (or empty: a character never saved), with every derived value computed by the
 * same rules as the server (Srd5eGameSystem.Normalize): the sheet shows the same numbers before saving.
 */
export function parseSheet(json: string | null | undefined): Srd5eSheet {
  let raw: Record<string, unknown> = {}
  if (json) { try { raw = (JSON.parse(json) as Record<string, unknown>) ?? {} } catch { raw = {} } }
  const level = clamp(num(raw.level, 1), 1, 20)
  const classKey = pick(raw.classKey, CLASS_KEYS, 'fighter')
  const speciesKey = pick(raw.speciesKey, SPECIES_KEYS, 'human')
  const rawAbilities = (raw.abilities ?? {}) as Record<string, unknown>
  const baseAbilities = Object.fromEntries(ABILITIES.map((a) => [a, clamp(num(rawAbilities[a], 10), 1, 30)])) as Record<Ability, number>
  const subclass = raw.subclass !== false
  const abilities = effectiveAbilities(baseAbilities, classKey, level)
  const rawChoices = (raw.choices ?? {}) as Record<string, unknown>
  const choices: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(rawChoices).slice(0, 80)) {
    if (Array.isArray(v)) choices[k.slice(0, 60)] = v.filter((x): x is string => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 40))
  }
  const feats: Srd5eFeat[] = (Array.isArray(raw.feats) ? raw.feats : [])
    .filter((f): f is Srd5eFeat => !!f && FEAT_KEYS.includes((f as Srd5eFeat).key))
    .slice(0, 30)
    .map((f) => ({
      id: str(f.id), key: f.key, source: (['asi', 'epic', 'species', 'class'] as const).includes(f.source) ? f.source : 'asi',
      level: clamp(num(f.level, 1), 1, 20), abilities: (Array.isArray(f.abilities) ? f.abilities : []).filter((a): a is Ability => ABILITIES.includes(a)).slice(0, 2),
    }))
  const rawUses = (raw.featureUses ?? {}) as Record<string, unknown>
  const featureUses: Record<string, number> = {}
  for (const [k, v] of Object.entries(rawUses).slice(0, 80)) { const n = num(v, 0); if (n > 0) featureUses[k.slice(0, 60)] = Math.min(999, n) }
  const speciesOptions = SPECIES_OPTIONS[speciesKey] ?? []
  const speciesOption = speciesOptions.includes(raw.speciesOption as string) ? (raw.speciesOption as string) : null
  const rawSkills = (raw.skills ?? {}) as Record<string, unknown>
  const skills: Partial<Record<Skill, number>> = {}
  for (const k of SKILL_KEYS) { const p = num(rawSkills[k], 0); if (p > 0) skills[k] = Math.min(2, p) }
  const exhaustion = clamp(num(raw.exhaustion, 0), 0, 6)

  const die = CLASSES[classKey].hitDie
  const hpMethod = raw.hpMethod === 'rolled' ? 'rolled' : 'fixed'
  const hpRolls = (Array.isArray(raw.hpRolls) ? raw.hpRolls : []).slice(0, 19).map((r) => clamp(num(r, 1), 1, die))
  const hpMaxBonus = clamp(num(raw.hpMaxBonus, 0), -999, 999)
  // An SRD creature: AC, HP (average or rolled for its token), initiative and PB from its stat block.
  const creature = typeof raw.monster === 'string' ? creatureOf(raw.monster) : null
  const hpRolled = creature ? clamp(num(raw.hpRolled, 0), 0, 9999) : 0
  const pvMax = creature ? (hpRolled || creature.hp) : pvMaxOf({ classKey, level, subclass, speciesKey, abilities, hpMethod, hpRolls, hpMaxBonus })
  const pvCurrent = raw.pvCurrent == null ? pvMax : clamp(num(raw.pvCurrent, pvMax), 0, pvMax)

  const acMode = raw.acMode === 'manual' ? 'manual' : 'unarmored'
  const shield = raw.shield === true
  const acManual = clamp(num(raw.acManual, 10), 0, 40)
  const acBonus = clamp(num(raw.acBonus, 0), -10, 10)
  const armorKey = ARMOR_KEYS.includes(raw.armorKey as ArmorKey) ? (raw.armorKey as ArmorKey) : null
  const weapons = (Array.isArray(raw.weapons) ? raw.weapons : [])
    .filter((w): w is Srd5eWeapon => !!w && WEAPON_KEYS.includes((w as Srd5eWeapon).key))
    .slice(0, 20)
    .map((w) => ({ id: str(w.id), key: w.key, magic: clamp(num(w.magic, 0), 0, 3), qty: clamp(num(w.qty, 1), 1, 99) }))
  const masteries = [...new Set((Array.isArray(raw.masteries) ? raw.masteries : []).filter((k): k is WeaponKey => WEAPON_KEYS.includes(k as WeaponKey)))]
  const allowed = CLASSES[classKey].masteries?.[level - 1] ?? 0
  // Weapon Mastery: kinds the class is proficient with (Barbarian: Melee only), as many as its level allows.
  // (Divine Order and Primal Order give Martial weapons to classes without Weapon Mastery: no effect here.)
  const martial = CLASSES[classKey].martial
  const proficient = (k: WeaponKey) => {
    const w = WEAPONS[k]
    const props = w.props as readonly string[]
    return !w.martial || martial === 'all' || (martial === 'light' && props.includes('light'))
      || (martial === 'finesseOrLight' && (props.includes('finesse') || props.includes('light')))
  }
  const keptMasteries = masteries.filter((k) => proficient(k) && !(classKey === 'barbarian' && WEAPONS[k].ranged)).slice(0, allowed)
  const initiativeBonus = clamp(num(raw.initiativeBonus, 0), -20, 20)
  const backgroundKey = pick(raw.backgroundKey, BACKGROUND_KEYS, 'soldier')
  const slots = (Array.isArray(raw.spellSlotsUsed) ? raw.spellSlotsUsed : []).slice(0, 9).map((u) => clamp(num(u, 0), 0, 4))
  while (slots.length < 9) slots.push(0)
  const rawCurrency = (raw.currency ?? {}) as Record<string, unknown>
  const spellList = (v: unknown, cantrip: boolean, max: number) => [...new Set((Array.isArray(v) ? v : [])
    .filter((k): k is string => typeof k === 'string' && !!spellOf(k) && (spellOf(k)!.l === 0) === cantrip))].slice(0, max)
  const rawConc = raw.concentration as { key?: unknown; level?: unknown } | null | undefined
  const concentration = rawConc && typeof rawConc.key === 'string' && spellOf(rawConc.key)
    ? { key: rawConc.key, level: clamp(num(rawConc.level, spellOf(rawConc.key)!.l), 0, 9) } : null

  return {
    level,
    xp: Math.max(0, num(raw.xp, 0)),
    classKey,
    speciesKey,
    backgroundKey,
    subclass,
    speciesOption,
    size: raw.size === 'small' && (SPECIES[speciesKey].sizes as readonly string[]).includes('small') ? 'small' : SPECIES[speciesKey].sizes[0],
    abilities,
    baseAbilities,
    feats,
    choices,
    featureUses,
    raging: raw.raging === true && classKey === 'barbarian',
    created: raw.created === true,
    saveProfs: (Array.isArray(raw.saveProfs) ? raw.saveProfs : []).filter((a): a is Ability => ABILITIES.includes(a as Ability)),
    skills,
    pvCurrent,
    hpTemp: clamp(num(raw.hpTemp, 0), 0, 999),
    hpMethod,
    hpRolls,
    hpMaxBonus,
    hitDiceSpent: clamp(num(raw.hitDiceSpent, 0), 0, level),
    deathSuccesses: pvCurrent > 0 ? 0 : clamp(num(raw.deathSuccesses, 0), 0, 3),
    deathFailures: pvCurrent > 0 ? 0 : clamp(num(raw.deathFailures, 0), 0, 3),
    exhaustion,
    inspiration: raw.inspiration === true,
    acMode,
    acManual,
    armorKey,
    shield,
    acBonus,
    initiativeBonus,
    speedBonus: clamp(num(raw.speedBonus, 0), -120, 120),
    spellSlotsUsed: slots,
    pactSlotsUsed: clamp(num(raw.pactSlotsUsed, 0), 0, 4),
    cantrips: spellList(raw.cantrips, true, 12),
    prepared: spellList(raw.prepared, false, 30),
    spellbook: classKey === 'wizard' ? spellList(raw.spellbook, false, 200) : [],
    concentration: pvCurrent > 0 ? concentration : null,
    concentrationDc: concentration && pvCurrent > 0 ? clamp(num(raw.concentrationDc, 0), 0, 30) : 0,
    weapons,
    masteries: keptMasteries,
    attacks: (Array.isArray(raw.attacks) ? raw.attacks : []) as Srd5eAttack[],
    features: (Array.isArray(raw.features) ? raw.features : []) as Srd5eFeature[],
    currency: {
      cp: Math.max(0, num(rawCurrency.cp, 0)), sp: Math.max(0, num(rawCurrency.sp, 0)), ep: Math.max(0, num(rawCurrency.ep, 0)),
      gp: Math.max(0, num(rawCurrency.gp, 0)), pp: Math.max(0, num(rawCurrency.pp, 0)),
    },
    languages: str(raw.languages),
    training: str(raw.training),
    notes: str(raw.notes),
    monster: creature ? (raw.monster as string) : null,
    rollHp: !!creature && raw.rollHp === true,
    hpRolled,
    pvMax,
    ac: creature ? creature.ac : computeAc({ classKey, level, subclass, abilities, armorKey, shield, acMode, acManual, acBonus, backgroundKey, feats }),
    initiative: creature ? creature.i - 2 * exhaustion : initiativeValue({ abilities, initiativeBonus, exhaustion, level, backgroundKey, feats }),
    proficiencyBonus: creature ? creature.pb : proficiencyBonus(level),
  }
}
