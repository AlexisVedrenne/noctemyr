// Rules of the SRD 5.2.1 computed by the sheet (same as the server's Srd5eGameSystem; the server stores the
// derived values it needs: pvMax, ac, initiative, proficiencyBonus, and gives the initiative's edge).
// Pure functions, no state.
import {
  ABILITIES, ARMORS, BACKGROUNDS, CLASSES, FULL_CASTER_SLOTS, HALF_CASTER_SLOTS, PACT_SLOTS, SHIELD, SKILLS, SPECIES, WEAPONS, XP_FOR_LEVEL,
  type Ability, type ArmorCategory, type ArmorKey, type BackgroundKey, type ClassKey, type Skill, type SpeciesKey, type WeaponKey,
} from './data'
import {
  BACKGROUND_FEAT, CLASS_FEATURES, MARTIAL_ARTS_DIE, RAGE_DAMAGE, SUBCLASS_LEVEL, UNARMORED_MOVEMENT, USES, TRAIT_LEVEL, picked,
  type FeatKey, type FeatureRef, type Recharge, type UsesContext,
} from './progression'
import type { Srd5eFeat, Srd5eSheet } from './types'

export type RollMode = 'normal' | 'adv' | 'dis'

export const modOf = (score: number) => Math.floor((score - 10) / 2)
export const proficiencyBonus = (level: number) => 2 + Math.floor((Math.min(20, Math.max(1, level)) - 1) / 4)
export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

export const abilityMod = (s: Srd5eSheet, a: Ability) => modOf(s.abilities[a])
export const classOf = (s: Srd5eSheet) => CLASSES[s.classKey]

// ── Features and feats ──────────────────────────────────────────────────

type Progress = { classKey: ClassKey; level: number; subclass: boolean }
/** A class feature reached at this level (subclass features: the SRD subclass, from level 3). */
export function hasFeature(s: Progress, key: string): boolean {
  const f = CLASS_FEATURES[s.classKey].find((x) => x.key === key)
  return !!f && s.level >= f.level && (!f.sub || (s.subclass && s.level >= SUBCLASS_LEVEL))
}
/** The class features reached, in the order of the SRD (subclass ones after the class ones). */
export const featuresOf = (s: Progress): FeatureRef[] =>
  CLASS_FEATURES[s.classKey].filter((f) => s.level >= f.level && (!f.sub || (s.subclass && s.level >= SUBCLASS_LEVEL)))

type FeatHolder = { backgroundKey: BackgroundKey; feats: Srd5eFeat[] }
/** Feats of the character: the background's, then those taken. */
export const featKeys = (s: FeatHolder): FeatKey[] => [BACKGROUND_FEAT[s.backgroundKey], ...s.feats.map((f) => f.key)]
export const hasFeat = (s: FeatHolder, key: FeatKey) => featKeys(s).includes(key)
export const choiceOf = (s: Srd5eSheet, key: string) => picked(s.choices, key)

/** Level 20 features: Primal Champion (Barbarian, Str and Con +4) and Body and Mind (Monk, Dex and Wis +4), to 25. */
export function effectiveAbilities(base: Record<Ability, number>, classKey: ClassKey, level: number): Record<Ability, number> {
  const up: Ability[] = level >= 20 ? (classKey === 'barbarian' ? ['str', 'con'] : classKey === 'monk' ? ['dex', 'wis'] : []) : []
  return Object.fromEntries(ABILITIES.map((a) => [a, up.includes(a) ? Math.min(25, base[a] + 4) : base[a]])) as Record<Ability, number>
}

/** Uses of a counted feature (null = no counter), from the sheet. */
export function usesOf(s: Srd5eSheet, key: string): { max: number; recharge: Recharge; shortRegain?: number; pool?: boolean } | null {
  const def = USES[key]
  if (!def || s.level < (TRAIT_LEVEL[key] ?? 0)) return null
  const c: UsesContext = { level: s.level, pb: s.proficiencyBonus, mod: (a) => abilityMod(s, a) }
  return { max: def.max(c), recharge: def.recharge(c), ...(def.shortRegain ? { shortRegain: def.shortRegain } : {}), ...(def.pool ? { pool: true } : {}) }
}

// ── Saving throws and skills ────────────────────────────────────────────

/** Saving throws: the class's two, those added on the sheet, Slippery Mind (Wis, Cha), Disciplined Survivor (all). */
export function saveProficient(s: Srd5eSheet, a: Ability): boolean {
  return (classOf(s).saves as readonly Ability[]).includes(a) || s.saveProfs.includes(a)
    || (hasFeature(s, 'rogue.slipperyMind') && (a === 'wis' || a === 'cha'))
    || hasFeature(s, 'monk.disciplinedSurvivor')
}
/** A saving throw proficiency given by a feature (not a box to tick). */
export const saveFromFeature = (s: Srd5eSheet, a: Ability) =>
  (hasFeature(s, 'rogue.slipperyMind') && (a === 'wis' || a === 'cha')) || hasFeature(s, 'monk.disciplinedSurvivor')
/** Aura of Protection: + Charisma modifier (minimum +1) to the Paladin's saving throws. */
export const auraBonus = (s: Srd5eSheet) => (hasFeature(s, 'paladin.auraOfProtection') ? Math.max(1, abilityMod(s, 'cha')) : 0)
export const saveBonus = (s: Srd5eSheet, a: Ability) => abilityMod(s, a) + (saveProficient(s, a) ? s.proficiencyBonus : 0) + auraBonus(s)

/** 0 none, 1 proficiency, 2 Expertise. The background's two skills are always at least proficient. */
export function skillLevel(s: Srd5eSheet, k: Skill): 0 | 1 | 2 {
  const own = Math.min(2, Math.max(0, s.skills[k] ?? 0)) as 0 | 1 | 2
  const fromBackground = (BACKGROUNDS[s.backgroundKey].skills as readonly Skill[]).includes(k)
  return fromBackground ? (Math.max(1, own) as 1 | 2) : own
}
export const isBackgroundSkill = (s: Srd5eSheet, k: Skill) => (BACKGROUNDS[s.backgroundKey].skills as readonly Skill[]).includes(k)
/** Bonus a feature adds to a skill: Jack of All Trades, Thaumaturge (Arcana, Religion), Magician (Arcana, Nature). */
export function skillFeatureBonus(s: Srd5eSheet, k: Skill): number {
  let bonus = 0
  if (skillLevel(s, k) === 0 && hasFeature(s, 'bard.jackOfAllTrades')) bonus += Math.floor(s.proficiencyBonus / 2)
  const wis = Math.max(1, abilityMod(s, 'wis'))
  if ((k === 'arcana' || k === 'religion') && hasFeature(s, 'cleric.divineOrder') && choiceOf(s, 'cleric.divineOrder').includes('thaumaturge')) bonus += wis
  if ((k === 'arcana' || k === 'nature') && hasFeature(s, 'druid.primalOrder') && choiceOf(s, 'druid.primalOrder').includes('magician')) bonus += wis
  return bonus
}
/** Skill bonus: ability + proficiency (twice with Expertise) + what features add. */
export const skillBonus = (s: Srd5eSheet, k: Skill) => abilityMod(s, SKILLS[k]) + skillLevel(s, k) * s.proficiencyBonus + skillFeatureBonus(s, k)

/** Passive Perception = 10 + Wisdom (Perception) bonus (Rules Glossary). */
export const passivePerception = (s: Srd5eSheet) => 10 + skillBonus(s, 'perception')

// ── Speed, senses ───────────────────────────────────────────────────────

const heavyArmor = (s: Srd5eSheet) => armorOf(s)?.category === 'heavy'
/** Bonus of the features: Fast Movement and Roving (not in Heavy armor), Unarmored Movement (no armor, no Shield). */
export function speedFeatureBonus(s: Srd5eSheet): number {
  let b = 0
  if (hasFeature(s, 'barbarian.fastMovement') && !heavyArmor(s)) b += 10
  if (hasFeature(s, 'ranger.roving') && !heavyArmor(s)) b += 10
  if (hasFeature(s, 'monk.unarmoredMovement') && !s.armorKey && !s.shield) b += UNARMORED_MOVEMENT(s.level)
  return b
}
/** The species' Speed (Wood Elf: 35 feet). */
export const baseSpeed = (s: Srd5eSheet) => (s.speciesKey === 'elf' && s.speciesOption === 'woodElf' ? 35 : SPECIES[s.speciesKey].speed)
/**
 * Speed in feet: the species', the features', minus 5 per Exhaustion level, minus 10 in an armor whose Strength
 * the character lacks (Equipment, "Armor"), plus a bonus typed on the sheet.
 */
export const speedFeet = (s: Srd5eSheet) =>
  Math.max(0, baseSpeed(s) + speedFeatureBonus(s) + s.speedBonus - 5 * s.exhaustion - (armorTooHeavy(s) ? 10 : 0))
/** Darkvision in feet (Drow: 120). */
export const darkvisionOf = (s: Srd5eSheet) => (s.speciesKey === 'elf' && s.speciesOption === 'drow' ? 120 : SPECIES[s.speciesKey].darkvision)
/** The French SRD writes 9 m for 30 feet (1,5 m per 5 feet). */
export const feetToMeters = (feet: number) => (feet / 5) * 1.5

// ── Spellcasting ────────────────────────────────────────────────────────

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

// ── Dice ────────────────────────────────────────────────────────────────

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

// ── Hit Points, initiative (stored by the server too) ───────────────────

interface HpParts extends Progress {
  speciesKey: SpeciesKey; abilities: Record<Ability, number>; hpMethod: 'fixed' | 'rolled'; hpRolls: number[]; hpMaxBonus: number
}
/**
 * Hit Point maximum: level 1 = top of the Hit Point Die + Con, every later level the fixed value (die / 2 + 1)
 * or the roll, + Con, at least 1 per level; Dwarven Toughness +1 per level; Draconic Resilience +3 at Sorcerer
 * level 3 and +1 per later level (= + level); + the bonus of the sheet.
 */
export function pvMaxOf(p: HpParts): number {
  const die = CLASSES[p.classKey].hitDie
  const con = modOf(p.abilities.con)
  let max = die + con
  for (let l = 2; l <= p.level; l++) {
    const gain = p.hpMethod === 'rolled' && l - 2 < p.hpRolls.length ? p.hpRolls[l - 2]! : die / 2 + 1
    max += Math.max(1, gain + con)
  }
  if (p.speciesKey === 'dwarf') max += p.level
  if (hasFeature(p, 'sorcerer.draconicResilience')) max += p.level
  return Math.max(1, max + p.hpMaxBonus)
}

/** Initiative = Dexterity check: Dex + the sheet's bonus − 2 per Exhaustion level; Alert: + Proficiency Bonus. */
export function initiativeValue(p: { abilities: Record<Ability, number>; initiativeBonus: number; exhaustion: number; level: number } & FeatHolder): number {
  return modOf(p.abilities.dex) + p.initiativeBonus - 2 * p.exhaustion + (hasFeat(p, 'alert') ? proficiencyBonus(p.level) : 0)
}

// ── Armor and Shield (Equipment, "Armor"; Rules Glossary, "Armor Training") ──

/** Armor training of the class, + Heavy (Divine Order: Protector) or Medium (Primal Order: Warden). */
export function armorTraining(s: Progress & { choices: Record<string, string[]> }): ArmorCategory[] {
  const list: ArmorCategory[] = [...CLASSES[s.classKey].armor]
  if (hasFeature(s, 'cleric.divineOrder') && picked(s.choices, 'cleric.divineOrder').includes('protector')) list.push('heavy')
  if (hasFeature(s, 'druid.primalOrder') && picked(s.choices, 'druid.primalOrder').includes('warden')) list.push('medium')
  return list
}

interface AcParts extends Progress, FeatHolder {
  abilities: Record<Ability, number>
  armorKey: ArmorKey | null
  shield: boolean
  acMode: 'unarmored' | 'manual'
  acManual: number
  acBonus: number
}

/** A Shield gives its +2 only with training. */
export const shieldTrained = (classKey: ClassKey) => CLASSES[classKey].shields

/** Base AC without armor: the best of 10 + Dex and the Unarmored Defense of the class (or Draconic Resilience). */
function unarmoredBase(p: AcParts): { base: number; kind: 'default' | 'barbarian' | 'monk' | 'draconic' } {
  const dex = modOf(p.abilities.dex)
  let best = { base: 10 + dex, kind: 'default' as 'default' | 'barbarian' | 'monk' | 'draconic' }
  const consider = (base: number, kind: 'barbarian' | 'monk' | 'draconic') => { if (base > best.base) best = { base, kind } }
  if (p.classKey === 'barbarian') consider(10 + dex + modOf(p.abilities.con), 'barbarian')
  else if (p.classKey === 'monk' && !p.shield) consider(10 + dex + modOf(p.abilities.wis), 'monk')
  else if (hasFeature(p, 'sorcerer.draconicResilience')) consider(10 + dex + modOf(p.abilities.cha), 'draconic')
  return best
}

/**
 * Armor Class (same as the server's Srd5eGameSystem): a value typed on the sheet, or the armor worn
 * (Light: base + Dex; Medium: base + Dex up to 2; Heavy: base) + 1 with the Defense feat, or without armor the
 * best of 10 + Dex and the class's Unarmored Defense (Barbarian + Con, Shield allowed; Monk + Wis, without
 * Shield; Draconic Resilience + Cha); + 2 for a Shield with training; + the bonus of the sheet.
 */
export function computeAc(p: AcParts): number {
  const dex = modOf(p.abilities.dex)
  const shield = p.shield && shieldTrained(p.classKey) ? SHIELD.ac : 0
  if (p.acMode === 'manual') return p.acManual + shield + p.acBonus
  let base: number
  if (p.armorKey) {
    const a = ARMORS[p.armorKey]
    base = a.category === 'light' ? a.base + dex : a.category === 'medium' ? a.base + Math.min(2, dex) : a.base
    if (hasFeat(p, 'defense')) base += 1
  } else base = unarmoredBase(p).base
  return base + shield + p.acBonus
}
/** Which unarmored formula gives the AC (for its tooltip). */
export const unarmoredKind = (s: Srd5eSheet) => unarmoredBase(s).kind

export const armorOf = (s: Srd5eSheet) => (s.armorKey ? ARMORS[s.armorKey] : null)
/** Training with an armor (no armor = nothing to train). */
export const armorTrainedFor = (s: Srd5eSheet, armorKey: ArmorKey | null) => !armorKey || armorTraining(s).includes(ARMORS[armorKey].category)
/** Armor without training: Disadvantage on every D20 Test with Strength or Dexterity, no spells. */
export const armorUntrained = (s: Srd5eSheet) => !armorTrainedFor(s, s.armorKey)
/** An armor whose Strength score the character lacks: Speed −10 feet. */
export const armorTooHeavy = (s: Srd5eSheet) => { const a = armorOf(s); return !!a?.str && s.abilities.str < a.str }
export const shieldUseless = (s: Srd5eSheet) => s.shield && !shieldTrained(s.classKey)
/** No spells in an armor without training, nor while raging (Rage: "No Concentration or Spells"). */
export const spellsBlocked = (s: Srd5eSheet) => armorUntrained(s) || s.raging

// ── Advantage and Disadvantage given by the rules ───────────────────────

/** Why a D20 Test has Disadvantage forced by the rules (empty = none). */
export type DisReason = 'armor' | 'stealth' | 'heavy'
export function testDisadvantage(s: Srd5eSheet, ability: Ability, skill?: Skill): DisReason[] {
  const r: DisReason[] = []
  if (armorUntrained(s) && (ability === 'str' || ability === 'dex')) r.push('armor')
  if (skill === 'stealth' && armorOf(s)?.stealthDis) r.push('stealth')
  return r
}
/** Why a D20 Test has Advantage given by a feature or a trait (empty = none). */
export type AdvReason = 'rage' | 'dangerSense' | 'gnomishCunning' | 'remarkableAthlete' | 'feralInstinct'
/** Saving throws: Rage (Str), Danger Sense (Dex), Gnomish Cunning (Int, Wis, Cha). */
export function saveAdvantage(s: Srd5eSheet, a: Ability): AdvReason[] {
  const r: AdvReason[] = []
  if (s.raging && a === 'str') r.push('rage')
  if (a === 'dex' && hasFeature(s, 'barbarian.dangerSense')) r.push('dangerSense')
  if (s.speciesKey === 'gnome' && (a === 'int' || a === 'wis' || a === 'cha')) r.push('gnomishCunning')
  return r
}
/** Ability checks: Rage (Str), Remarkable Athlete (Str (Athletics)). */
export function checkAdvantage(s: Srd5eSheet, a: Ability, skill?: Skill): AdvReason[] {
  const r: AdvReason[] = []
  if (s.raging && a === 'str') r.push('rage')
  if (skill === 'athletics' && hasFeature(s, 'fighter.remarkableAthlete')) r.push('remarkableAthlete')
  return r
}
/** Initiative: Advantage with Feral Instinct or Remarkable Athlete. */
export function initiativeAdvantage(s: Srd5eSheet): AdvReason[] {
  const r: AdvReason[] = []
  if (hasFeature(s, 'barbarian.feralInstinct')) r.push('feralInstinct')
  if (hasFeature(s, 'fighter.remarkableAthlete')) r.push('remarkableAthlete')
  return r
}

/**
 * Mode of a roll: the mode chosen (selector, Shift, Ctrl), Disadvantage and Advantage given by the rules.
 * Advantage and Disadvantage cancel each other: then the roll is normal (Playing the Game, "Advantage/Disadvantage").
 */
export function combineMode(chosen: RollMode, forcedDis: boolean, forcedAdv = false): RollMode {
  const adv = chosen === 'adv' || forcedAdv
  const dis = chosen === 'dis' || forcedDis
  return adv && dis ? 'normal' : adv ? 'adv' : dis ? 'dis' : 'normal'
}

// ── Weapons (Equipment, "Weapons") ──

export const weaponOf = (key: WeaponKey) => WEAPONS[key]
const has = (key: WeaponKey, prop: string) => (WEAPONS[key].props as readonly string[]).includes(prop)

/** Martial weapons of the class (Monk: Light; Rogue: Finesse or Light); Protector and Warden: all. */
export function martialTraining(s: Srd5eSheet): 'all' | 'light' | 'finesseOrLight' | null {
  if (hasFeature(s, 'cleric.divineOrder') && choiceOf(s, 'cleric.divineOrder').includes('protector')) return 'all'
  if (hasFeature(s, 'druid.primalOrder') && choiceOf(s, 'druid.primalOrder').includes('warden')) return 'all'
  return classOf(s).martial
}
/** Simple weapons for all; Martial ones by the class. */
export function weaponProficient(s: Srd5eSheet, key: WeaponKey): boolean {
  const w = WEAPONS[key]
  if (!w.martial) return true
  const m = martialTraining(s)
  if (m === 'all') return true
  if (m === 'light') return has(key, 'light')
  if (m === 'finesseOrLight') return has(key, 'finesse') || has(key, 'light')
  return false
}

/** Monk weapons: Simple Melee weapons, Martial Melee weapons with the Light property (Martial Arts). */
export const isMonkWeapon = (key: WeaponKey) => !WEAPONS[key].ranged && (!WEAPONS[key].martial || has(key, 'light'))
/** Martial Arts works unarmored and without a Shield. */
export const martialArtsActive = (s: Srd5eSheet) => hasFeature(s, 'monk.martialArts') && !s.armorKey && !s.shield

/**
 * Ability of a weapon: Finesse = the better of Str and Dex; Ranged = Dex; Melee (thrown too) = Str;
 * Monk weapons with Martial Arts: the better of Str and Dex.
 */
export function weaponAbility(s: Srd5eSheet, key: WeaponKey): Ability {
  if (has(key, 'finesse') || (martialArtsActive(s) && isMonkWeapon(key))) return abilityMod(s, 'dex') > abilityMod(s, 'str') ? 'dex' : 'str'
  return WEAPONS[key].ranged ? 'dex' : 'str'
}
/** Archery: +2 to attack rolls with Ranged weapons. */
export const weaponAttack = (s: Srd5eSheet, key: WeaponKey, magic: number) =>
  abilityMod(s, weaponAbility(s, key)) + (weaponProficient(s, key) ? s.proficiencyBonus : 0) + magic
  + (WEAPONS[key].ranged && hasFeat(s, 'archery') ? 2 : 0)

/** Disadvantage on the attack roll: Heavy weapon with Str (melee) or Dex (ranged) below 13; armor without training. */
export function weaponDisadvantage(s: Srd5eSheet, key: WeaponKey): DisReason[] {
  const r: DisReason[] = []
  const w = WEAPONS[key]
  if (has(key, 'heavy') && (w.ranged ? s.abilities.dex : s.abilities.str) < 13) r.push('heavy')
  if (armorUntrained(s)) r.push('armor')
  return r
}

/** Rage Damage: attacks using Strength while raging. */
export const rageBonus = (s: Srd5eSheet, ability: Ability) => (s.raging && ability === 'str' ? RAGE_DAMAGE(s.level) : 0)
const dieSides = (dice: string) => parseDamage(dice)?.sides ?? 0

export type DamageHand = 'one' | 'two' | 'offhand'
/**
 * Damage dice and modifier of a weapon: two hands = the Versatile die; the extra attack of the Light
 * property (offhand) adds the modifier only when negative (Two-Weapon Fighting: always). Magic bonus to both,
 * Rage Damage to attacks using Strength. Martial Arts: the Martial Arts die when it is bigger. "1" (Blowgun) = no die.
 */
export function weaponDamage(s: Srd5eSheet, key: WeaponKey, magic: number, hand: DamageHand): { dice: string; modifier: number } {
  const w: { damage: string; versatile?: string } = WEAPONS[key]
  const ability = weaponAbility(s, key)
  const mod = abilityMod(s, ability)
  let dice = hand === 'two' && w.versatile ? w.versatile : w.damage
  if (martialArtsActive(s) && isMonkWeapon(key) && MARTIAL_ARTS_DIE(s.level) > dieSides(dice)) dice = `1d${MARTIAL_ARTS_DIE(s.level)}`
  const own = hand === 'offhand' && !hasFeat(s, 'twoWeaponFighting') ? Math.min(0, mod) : mod
  return { dice, modifier: own + magic + rageBonus(s, ability) }
}

/** Unarmed Strike: Str + Proficiency Bonus, 1 + Str Bludgeoning; Martial Arts: the better of Str and Dex, the Martial Arts die. */
export function unarmedStrike(s: Srd5eSheet): { ability: Ability; attack: number; dice: string | null; modifier: number } {
  const ma = martialArtsActive(s)
  const ability: Ability = ma && abilityMod(s, 'dex') > abilityMod(s, 'str') ? 'dex' : 'str'
  const mod = abilityMod(s, ability)
  return { ability, attack: mod + s.proficiencyBonus, dice: ma ? `1d${MARTIAL_ARTS_DIE(s.level)}` : null, modifier: mod + rageBonus(s, ability) }
}

/** Critical Hit on 19 (Improved Critical) or 18 (Superior Critical) with weapons and Unarmed Strikes. */
export const critMin = (s: Srd5eSheet) => (hasFeature(s, 'fighter.superiorCritical') ? 18 : hasFeature(s, 'fighter.improvedCritical') ? 19 : 20)
/** Sneak Attack: Finesse or Ranged weapon. */
export const sneakWeapon = (s: Srd5eSheet, key: WeaponKey) => hasFeature(s, 'rogue.sneakAttack') && (has(key, 'finesse') || WEAPONS[key].ranged)

/** Weapon Mastery: how many kinds of weapons the class unlocks at its level (0 = none). */
export const masteryCount = (s: Srd5eSheet) => classOf(s).masteries?.[s.level - 1] ?? 0
/** A kind the class may pick: proficient with it; Barbarian: Melee weapons only. */
export const masteryAllowed = (s: Srd5eSheet, key: WeaponKey) =>
  masteryCount(s) > 0 && weaponProficient(s, key) && !(s.classKey === 'barbarian' && WEAPONS[key].ranged)
export const masteryActive = (s: Srd5eSheet, key: WeaponKey) => masteryAllowed(s, key) && s.masteries.includes(key)
/** Topple: Constitution save DC 8 + ability modifier of the attack + Proficiency Bonus. */
export const toppleDc = (s: Srd5eSheet, key: WeaponKey) => 8 + abilityMod(s, weaponAbility(s, key)) + s.proficiencyBonus
