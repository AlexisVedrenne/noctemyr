// Rules of the SRD 5.2.1 computed by the sheet (same as the server's Srd5eGameSystem; the server stores the
// derived values it needs: pvMax, ac, initiative, proficiencyBonus). Pure functions, no state.
import {
  BACKGROUNDS, CLASSES, FULL_CASTER_SLOTS, HALF_CASTER_SLOTS, PACT_SLOTS, SKILLS, SPECIES, XP_FOR_LEVEL,
  type Ability, type Skill,
} from './data'
import type { Srd5eSheet } from './types'

export type RollMode = 'normal' | 'adv' | 'dis'

export const modOf = (score: number) => Math.floor((score - 10) / 2)
export const proficiencyBonus = (level: number) => 2 + Math.floor((Math.min(20, Math.max(1, level)) - 1) / 4)
export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

export const abilityMod = (s: Srd5eSheet, a: Ability) => modOf(s.abilities[a])
export const classOf = (s: Srd5eSheet) => CLASSES[s.classKey]

/** Saving throws: the class's two, plus any added on the sheet (a feat, a feature). */
export function saveProficient(s: Srd5eSheet, a: Ability): boolean {
  return (classOf(s).saves as readonly Ability[]).includes(a) || s.saveProfs.includes(a)
}
export const saveBonus = (s: Srd5eSheet, a: Ability) => abilityMod(s, a) + (saveProficient(s, a) ? s.proficiencyBonus : 0)

/** 0 none, 1 proficiency, 2 Expertise. The background's two skills are always at least proficient. */
export function skillLevel(s: Srd5eSheet, k: Skill): 0 | 1 | 2 {
  const own = Math.min(2, Math.max(0, s.skills[k] ?? 0)) as 0 | 1 | 2
  const fromBackground = (BACKGROUNDS[s.backgroundKey].skills as readonly Skill[]).includes(k)
  return fromBackground ? (Math.max(1, own) as 1 | 2) : own
}
export const isBackgroundSkill = (s: Srd5eSheet, k: Skill) => (BACKGROUNDS[s.backgroundKey].skills as readonly Skill[]).includes(k)
export const skillBonus = (s: Srd5eSheet, k: Skill) => abilityMod(s, SKILLS[k]) + skillLevel(s, k) * s.proficiencyBonus

/** Passive Perception = 10 + Wisdom (Perception) bonus (Rules Glossary). */
export const passivePerception = (s: Srd5eSheet) => 10 + skillBonus(s, 'perception')

/** Speed in feet: the species', minus 5 per Exhaustion level, plus a bonus typed on the sheet. */
export const speedFeet = (s: Srd5eSheet) => Math.max(0, SPECIES[s.speciesKey].speed + s.speedBonus - 5 * s.exhaustion)
/** The French SRD writes 9 m for 30 feet (1,5 m per 5 feet). */
export const feetToMeters = (feet: number) => (feet / 5) * 1.5

export const spellAbility = (s: Srd5eSheet): Ability | null => classOf(s).spellAbility
/** Spell save DC = 8 + spellcasting ability modifier + Proficiency Bonus; spell attack = modifier + Proficiency Bonus. */
export function spellDc(s: Srd5eSheet): number | null {
  const a = spellAbility(s)
  return a ? 8 + abilityMod(s, a) + s.proficiencyBonus : null
}
export function spellAttack(s: Srd5eSheet): number | null {
  const a = spellAbility(s)
  return a ? abilityMod(s, a) + s.proficiencyBonus : null
}

/** Spell slots per spell level (index 0 = level 1) of the class at its level; Pact Magic apart. */
export function spellSlots(s: Srd5eSheet): number[] {
  const caster = classOf(s).caster
  if (caster === 'full') return FULL_CASTER_SLOTS[s.level - 1] ?? []
  if (caster === 'half') return HALF_CASTER_SLOTS[s.level - 1] ?? []
  return []
}
export const pactSlots = (s: Srd5eSheet) => (classOf(s).caster === 'pact' ? PACT_SLOTS[s.level - 1]! : null)

/** XP needed for the next level (null at level 20). */
export const xpForNext = (level: number) => (level >= 20 ? null : XP_FOR_LEVEL[level]!)

/**
 * The d20 of a D20 Test: Advantage = 2d20 keep the highest, Disadvantage = 2d20 keep the lowest; every
 * Exhaustion level takes 2 off the roll (Rules Glossary, "Exhaustion").
 */
export function d20Formula(bonus: number, mode: RollMode, exhaustion: number): string {
  const total = bonus - 2 * exhaustion
  const die = mode === 'adv' ? '2d20kh1' : mode === 'dis' ? '2d20kl1' : '1d20'
  return total === 0 ? die : `${die}${signed(total)}`
}

/** "1d8", "2d6+1": dice that the chat can roll (one kind of die and a bonus). */
export function parseDamage(text: string): { count: number; sides: number; bonus: number } | null {
  const m = text.replace(/\s+/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i)
  if (!m) return null
  const count = m[1] ? parseInt(m[1], 10) : 1
  const sides = parseInt(m[2]!, 10)
  if (count < 1 || count > 100 || sides < 2 || sides > 1000) return null
  return { count, sides, bonus: m[3] ? parseInt(m[3], 10) : 0 }
}

/**
 * Damage formula of an attack: its dice + the ability modifier (when it adds it) + its bonus.
 * Critical Hit: the dice are rolled twice, the modifiers once (Playing the Game, "Critical Hits").
 */
export function damageFormula(dice: string, modifier: number, critical: boolean): string | null {
  const d = parseDamage(dice)
  if (!d) return null
  const bonus = d.bonus + modifier
  const count = critical ? d.count * 2 : d.count
  return `${count}d${d.sides}${bonus === 0 ? '' : signed(bonus)}`
}

/** Hit Point Die of the class; the dice left = level − spent. */
export const hitDie = (s: Srd5eSheet) => classOf(s).hitDie
export const hitDiceLeft = (s: Srd5eSheet) => Math.max(0, s.level - s.hitDiceSpent)
