// Rules of the SRD 5.2.1 computed by the sheet (same as the server's Srd5eGameSystem; the server stores the
// derived values it needs: pvMax, ac, initiative, proficiencyBonus). Pure functions, no state.
import {
  ARMORS, BACKGROUNDS, CLASSES, FULL_CASTER_SLOTS, HALF_CASTER_SLOTS, PACT_SLOTS, SHIELD, SKILLS, SPECIES, WEAPONS, XP_FOR_LEVEL,
  type Ability, type ArmorKey, type ClassKey, type Skill, type WeaponKey,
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

/**
 * Speed in feet: the species', minus 5 per Exhaustion level, minus 10 in an armor whose Strength the
 * character lacks (Equipment, "Armor"), plus a bonus typed on the sheet.
 */
export const speedFeet = (s: Srd5eSheet) =>
  Math.max(0, SPECIES[s.speciesKey].speed + s.speedBonus - 5 * s.exhaustion - (armorTooHeavy(s) ? 10 : 0))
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

// ── Armor and Shield (Equipment, "Armor"; Rules Glossary, "Armor Training") ──

interface AcParts {
  classKey: ClassKey
  abilities: Record<Ability, number>
  armorKey: ArmorKey | null
  shield: boolean
  acMode: 'unarmored' | 'manual'
  acManual: number
  acBonus: number
}

/** A Shield gives its +2 only with training. */
export const shieldTrained = (classKey: ClassKey) => CLASSES[classKey].shields
/** Training with the armor worn (no armor = nothing to train). */
export const armorTrainedFor = (classKey: ClassKey, armorKey: ArmorKey | null) =>
  !armorKey || (CLASSES[classKey].armor as readonly string[]).includes(ARMORS[armorKey].category)

/**
 * Armor Class (same as the server's Srd5eGameSystem): a value typed on the sheet, or the armor worn
 * (Light: base + Dex; Medium: base + Dex up to 2; Heavy: base), or without armor 10 + Dex, the
 * Barbarian's Unarmored Defense (+ Con, Shield allowed), the Monk's (+ Wis, without Shield);
 * + 2 for a Shield with training; + the bonus of the sheet (magic armor, ring…).
 */
export function computeAc(p: AcParts): number {
  const dex = modOf(p.abilities.dex)
  const shield = p.shield && shieldTrained(p.classKey) ? SHIELD.ac : 0
  if (p.acMode === 'manual') return p.acManual + shield + p.acBonus
  let base: number
  if (p.armorKey) {
    const a = ARMORS[p.armorKey]
    base = a.category === 'light' ? a.base + dex : a.category === 'medium' ? a.base + Math.min(2, dex) : a.base
  } else if (p.classKey === 'barbarian') base = 10 + dex + modOf(p.abilities.con)
  else if (p.classKey === 'monk' && !p.shield) base = 10 + dex + modOf(p.abilities.wis)
  else base = 10 + dex
  return base + shield + p.acBonus
}

export const armorOf = (s: Srd5eSheet) => (s.armorKey ? ARMORS[s.armorKey] : null)
/** Armor without training: Disadvantage on every D20 Test with Strength or Dexterity, no spells. */
export const armorUntrained = (s: Srd5eSheet) => !armorTrainedFor(s.classKey, s.armorKey)
/** An armor whose Strength score the character lacks: Speed −10 feet. */
export const armorTooHeavy = (s: Srd5eSheet) => { const a = armorOf(s); return !!a?.str && s.abilities.str < a.str }
export const shieldUseless = (s: Srd5eSheet) => s.shield && !shieldTrained(s.classKey)

/** Why a D20 Test has Disadvantage forced by the rules (empty = none). */
export type DisReason = 'armor' | 'stealth' | 'heavy'
export function testDisadvantage(s: Srd5eSheet, ability: Ability, skill?: Skill): DisReason[] {
  const r: DisReason[] = []
  if (armorUntrained(s) && (ability === 'str' || ability === 'dex')) r.push('armor')
  if (skill === 'stealth' && armorOf(s)?.stealthDis) r.push('stealth')
  return r
}

/**
 * Mode of a roll: the mode chosen (selector, Shift, Ctrl) and Disadvantage forced by the rules.
 * Advantage and Disadvantage cancel each other: then the roll is normal (Playing the Game, "Advantage/Disadvantage").
 */
export function combineMode(chosen: RollMode, forced: boolean): RollMode {
  if (!forced) return chosen
  return chosen === 'adv' ? 'normal' : 'dis'
}

// ── Weapons (Equipment, "Weapons") ──

export const weaponOf = (key: WeaponKey) => WEAPONS[key]
const has = (key: WeaponKey, prop: string) => (WEAPONS[key].props as readonly string[]).includes(prop)

/** Simple weapons for all; Martial ones by the class (Monk: Light; Rogue: Finesse or Light). */
export function weaponProficient(s: Srd5eSheet, key: WeaponKey): boolean {
  const w = WEAPONS[key]
  if (!w.martial) return true
  const m = classOf(s).martial
  if (m === 'all') return true
  if (m === 'light') return has(key, 'light')
  if (m === 'finesseOrLight') return has(key, 'finesse') || has(key, 'light')
  return false
}

/** Ability of a weapon: Finesse = the better of Str and Dex; Ranged = Dex; Melee (thrown too) = Str. */
export function weaponAbility(s: Srd5eSheet, key: WeaponKey): Ability {
  if (has(key, 'finesse')) return abilityMod(s, 'dex') > abilityMod(s, 'str') ? 'dex' : 'str'
  return WEAPONS[key].ranged ? 'dex' : 'str'
}
export const weaponAttack = (s: Srd5eSheet, key: WeaponKey, magic: number) =>
  abilityMod(s, weaponAbility(s, key)) + (weaponProficient(s, key) ? s.proficiencyBonus : 0) + magic

/** Disadvantage on the attack roll: Heavy weapon with Str (melee) or Dex (ranged) below 13; armor without training. */
export function weaponDisadvantage(s: Srd5eSheet, key: WeaponKey): DisReason[] {
  const r: DisReason[] = []
  const w = WEAPONS[key]
  if (has(key, 'heavy') && (w.ranged ? s.abilities.dex : s.abilities.str) < 13) r.push('heavy')
  if (armorUntrained(s)) r.push('armor')
  return r
}

export type DamageHand = 'one' | 'two' | 'offhand'
/**
 * Damage dice and modifier of a weapon: two hands = the Versatile die; the extra attack of the Light
 * property (offhand) adds the modifier only when negative. Magic bonus to both. "1" (Blowgun) = no die.
 */
export function weaponDamage(s: Srd5eSheet, key: WeaponKey, magic: number, hand: DamageHand): { dice: string; modifier: number } {
  const w: { damage: string; versatile?: string } = WEAPONS[key]
  const mod = abilityMod(s, weaponAbility(s, key))
  return {
    dice: hand === 'two' && w.versatile ? w.versatile : w.damage,
    modifier: (hand === 'offhand' ? Math.min(0, mod) : mod) + magic,
  }
}

/** Weapon Mastery: how many kinds of weapons the class unlocks at its level (0 = none). */
export const masteryCount = (s: Srd5eSheet) => classOf(s).masteries?.[s.level - 1] ?? 0
/** A kind the class may pick: proficient with it; Barbarian: Melee weapons only. */
export const masteryAllowed = (s: Srd5eSheet, key: WeaponKey) =>
  masteryCount(s) > 0 && weaponProficient(s, key) && !(s.classKey === 'barbarian' && WEAPONS[key].ranged)
export const masteryActive = (s: Srd5eSheet, key: WeaponKey) => masteryAllowed(s, key) && s.masteries.includes(key)
/** Topple: Constitution save DC 8 + ability modifier of the attack + Proficiency Bonus. */
export const toppleDc = (s: Srd5eSheet, key: WeaponKey) => 8 + abilityMod(s, weaponAbility(s, key)) + s.proficiencyBonus
