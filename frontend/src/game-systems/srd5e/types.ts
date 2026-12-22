import {
  ABILITIES, BACKGROUND_KEYS, CLASSES, CLASS_KEYS, SKILL_KEYS, SPECIES_KEYS,
  type Ability, type BackgroundKey, type ClassKey, type Skill, type SpeciesKey,
} from './data'
import { modOf, proficiencyBonus } from './rules'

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
  abilities: Record<Ability, number>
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
  acMode: 'unarmored' | 'manual'
  acManual: number
  shield: boolean
  acBonus: number
  initiativeBonus: number
  speedBonus: number
  spellSlotsUsed: number[]
  pactSlotsUsed: number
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
  const abilities = Object.fromEntries(ABILITIES.map((a) => [a, clamp(num(rawAbilities[a], 10), 1, 30)])) as Record<Ability, number>
  const rawSkills = (raw.skills ?? {}) as Record<string, unknown>
  const skills: Partial<Record<Skill, number>> = {}
  for (const k of SKILL_KEYS) { const p = num(rawSkills[k], 0); if (p > 0) skills[k] = Math.min(2, p) }
  const exhaustion = clamp(num(raw.exhaustion, 0), 0, 6)

  const die = CLASSES[classKey].hitDie
  const con = modOf(abilities.con)
  const hpMethod = raw.hpMethod === 'rolled' ? 'rolled' : 'fixed'
  const hpRolls = (Array.isArray(raw.hpRolls) ? raw.hpRolls : []).slice(0, 19).map((r) => clamp(num(r, 1), 1, die))
  let pvMax = die + con
  for (let l = 2; l <= level; l++) {
    const gain = hpMethod === 'rolled' && l - 2 < hpRolls.length ? hpRolls[l - 2]! : die / 2 + 1
    pvMax += Math.max(1, gain + con)
  }
  if (speciesKey === 'dwarf') pvMax += level
  const hpMaxBonus = clamp(num(raw.hpMaxBonus, 0), -999, 999)
  pvMax = Math.max(1, pvMax + hpMaxBonus)
  const pvCurrent = raw.pvCurrent == null ? pvMax : clamp(num(raw.pvCurrent, pvMax), 0, pvMax)

  const acMode = raw.acMode === 'manual' ? 'manual' : 'unarmored'
  const shield = raw.shield === true && !(classKey === 'monk' && acMode === 'unarmored')
  const acManual = clamp(num(raw.acManual, 10), 0, 40)
  const acBonus = clamp(num(raw.acBonus, 0), -10, 10)
  const dex = modOf(abilities.dex)
  const baseAc = acMode === 'manual' ? acManual
    : classKey === 'barbarian' ? 10 + dex + con
    : classKey === 'monk' ? 10 + dex + modOf(abilities.wis)
    : 10 + dex
  const initiativeBonus = clamp(num(raw.initiativeBonus, 0), -20, 20)
  const slots = (Array.isArray(raw.spellSlotsUsed) ? raw.spellSlotsUsed : []).slice(0, 9).map((u) => clamp(num(u, 0), 0, 4))
  while (slots.length < 9) slots.push(0)
  const rawCurrency = (raw.currency ?? {}) as Record<string, unknown>

  return {
    level,
    xp: Math.max(0, num(raw.xp, 0)),
    classKey,
    speciesKey,
    backgroundKey: pick(raw.backgroundKey, BACKGROUND_KEYS, 'soldier'),
    abilities,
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
    shield,
    acBonus,
    initiativeBonus,
    speedBonus: clamp(num(raw.speedBonus, 0), -120, 120),
    spellSlotsUsed: slots,
    pactSlotsUsed: clamp(num(raw.pactSlotsUsed, 0), 0, 4),
    attacks: (Array.isArray(raw.attacks) ? raw.attacks : []) as Srd5eAttack[],
    features: (Array.isArray(raw.features) ? raw.features : []) as Srd5eFeature[],
    currency: {
      cp: Math.max(0, num(rawCurrency.cp, 0)), sp: Math.max(0, num(rawCurrency.sp, 0)), ep: Math.max(0, num(rawCurrency.ep, 0)),
      gp: Math.max(0, num(rawCurrency.gp, 0)), pp: Math.max(0, num(rawCurrency.pp, 0)),
    },
    languages: str(raw.languages),
    training: str(raw.training),
    notes: str(raw.notes),
    pvMax,
    ac: baseAc + (shield ? 2 : 0) + acBonus,
    initiative: dex + initiativeBonus - 2 * exhaustion,
    proficiencyBonus: proficiencyBonus(level),
  }
}
