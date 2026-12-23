// Character creation and advancement of the SRD 5.2.1 (CC-BY-4.0, Wizards of the Coast LLC): features of each
// class level by level, their uses, the choices they ask for, feats, species options, starting equipment.
// Texts (names and descriptions, FR / EN) are in texts/*.json, loaded on demand (useSrdTexts).
// Server mirror of what changes a stored number: GameSystems/Srd5e/Srd5eSheet.cs.
import type { Ability, ArmorKey, BackgroundKey, ClassKey, Skill, SpeciesKey, WeaponKey } from './data'

// ── Class features (Classes, "<Class> Features" tables) ──────────────────

/** A feature of a class ("s" = of its SRD subclass, from level 3); key = its text in texts/*.json. */
export interface FeatureRef { key: string; level: number; sub: boolean }

/** "level:key" in the order of the SRD; "s" before the level = subclass feature. */
const RAW: Record<ClassKey, string> = {
  barbarian: '1:rage 1:unarmoredDefense 1:weaponMastery 2:dangerSense 2:recklessAttack 3:subclass 3:primalKnowledge 4:abilityScoreImprovement 5:extraAttack 5:fastMovement 7:feralInstinct 7:instinctivePounce 9:brutalStrike 11:relentlessRage 13:improvedBrutalStrike13 15:persistentRage 17:improvedBrutalStrike17 18:indomitableMight 19:epicBoon 20:primalChampion s3:frenzy s6:mindlessRage s10:retaliation s14:intimidatingPresence',
  bard: '1:bardicInspiration 1:spellcasting 2:expertise 2:jackOfAllTrades 3:subclass 4:abilityScoreImprovement 5:fontOfInspiration 7:countercharm 10:magicalSecrets 18:superiorInspiration 19:epicBoon 20:wordsOfCreation s3:bonusProficiencies s3:cuttingWords s6:magicalDiscoveries s14:peerlessSkill',
  cleric: '1:spellcasting 1:divineOrder 2:channelDivinity 3:subclass 4:abilityScoreImprovement 5:searUndead 7:blessedStrikes 10:divineIntervention 14:improvedBlessedStrikes 19:epicBoon 20:greaterDivineIntervention s3:discipleOfLife s3:lifeDomainSpells s3:preserveLife s6:blessedHealer s17:supremeHealing',
  druid: '1:spellcasting 1:druidic 1:primalOrder 2:wildShape 2:wildCompanion 3:subclass 4:abilityScoreImprovement 5:wildResurgence 7:elementalFury 15:improvedElementalFury 18:beastSpells 19:epicBoon 20:archdruid s3:circleOfTheLandSpells s3:landsAid s6:naturalRecovery s10:naturesWard s14:naturesSanctuary',
  fighter: '1:fightingStyle 1:secondWind 1:weaponMastery 2:actionSurge 2:tacticalMind 3:subclass 4:abilityScoreImprovement 5:extraAttack 5:tacticalShift 9:indomitable 9:tacticalMaster 11:twoExtraAttacks 13:studiedAttacks 19:epicBoon 20:threeExtraAttacks s3:improvedCritical s3:remarkableAthlete s7:additionalFightingStyle s10:heroicWarrior s15:superiorCritical s18:survivor',
  monk: '1:martialArts 1:unarmoredDefense 2:monksFocus 2:unarmoredMovement 2:uncannyMetabolism 3:deflectAttacks 3:subclass 4:abilityScoreImprovement 4:slowFall 5:extraAttack 5:stunningStrike 6:empoweredStrikes 7:evasion 9:acrobaticMovement 10:heightenedFocus 10:selfRestoration 13:deflectEnergy 14:disciplinedSurvivor 15:perfectFocus 18:superiorDefense 19:epicBoon 20:bodyAndMind s3:openHandTechnique s6:wholenessOfBody s11:fleetStep s17:quiveringPalm',
  paladin: '1:layOnHands 1:spellcasting 1:weaponMastery 2:fightingStyle 2:paladinsSmite 3:channelDivinity 3:subclass 4:abilityScoreImprovement 5:extraAttack 5:faithfulSteed 6:auraOfProtection 9:abjureFoes 10:auraOfCourage 11:radiantStrikes 14:restoringTouch 18:auraExpansion 19:epicBoon s3:oathOfDevotionSpells s3:sacredWeapon s7:auraOfDevotion s15:smiteOfProtection s20:holyNimbus',
  ranger: '1:spellcasting 1:favoredEnemy 1:weaponMastery 2:deftExplorer 2:fightingStyle 3:subclass 4:abilityScoreImprovement 5:extraAttack 6:roving 9:expertise 10:tireless 13:relentlessHunter 14:naturesVeil 17:preciseHunter 18:feralSenses 19:epicBoon 20:foeSlayer s3:huntersLore s3:huntersPrey s7:defensiveTactics s11:superiorHuntersPrey s15:superiorHuntersDefense',
  rogue: '1:expertise 1:sneakAttack 1:thievesCant 1:weaponMastery 2:cunningAction 3:subclass 3:steadyAim 4:abilityScoreImprovement 5:cunningStrike 5:uncannyDodge 7:evasion 7:reliableTalent 11:improvedCunningStrike 14:deviousStrikes 15:slipperyMind 18:elusive 19:epicBoon 20:strokeOfLuck s3:fastHands s3:secondStoryWork s9:supremeSneak s13:useMagicDevice s17:thiefsReflexes',
  sorcerer: '1:spellcasting 1:innateSorcery 2:fontOfMagic 2:metamagic 3:subclass 4:abilityScoreImprovement 5:sorcerousRestoration 7:sorceryIncarnate 19:epicBoon 20:arcaneApotheosis s3:draconicResilience s3:draconicSpells s6:elementalAffinity s14:dragonWings s18:dragonCompanion',
  warlock: '1:eldritchInvocations 1:pactMagic 2:magicalCunning 3:subclass 4:abilityScoreImprovement 9:contactPatron 11:mysticArcanum 19:epicBoon 20:eldritchMaster s3:darkOnesBlessing s3:fiendSpells s6:darkOnesOwnLuck s10:fiendishResilience s14:hurlThroughHell',
  wizard: '1:spellcasting 1:ritualAdept 1:arcaneRecovery 2:scholar 3:subclass 4:abilityScoreImprovement 5:memorizeSpell 18:spellMastery 19:epicBoon 20:signatureSpells s3:evocationSavant s3:potentCantrip s6:sculptSpells s10:empoweredEvocation s14:overchannel',
}

export const CLASS_FEATURES = Object.fromEntries(Object.entries(RAW).map(([cls, raw]) => [cls, raw.split(' ').map((part) => {
  const sub = part.startsWith('s')
  const [level, key] = (sub ? part.slice(1) : part).split(':') as [string, string]
  return { key: `${cls}.${key}`, level: Number(level), sub }
})])) as Record<ClassKey, FeatureRef[]>

/** Ability Score Improvement levels (feature repeated at the levels its text gives). */
export const ASI_LEVELS: Record<ClassKey, number[]> = {
  barbarian: [4, 8, 12, 16], bard: [4, 8, 12, 16], cleric: [4, 8, 12, 16], druid: [4, 8, 12, 16],
  fighter: [4, 6, 8, 12, 14, 16], monk: [4, 8, 12, 16], paladin: [4, 8, 12, 16], ranger: [4, 8, 12, 16],
  rogue: [4, 8, 10, 12, 16], sorcerer: [4, 8, 12, 16], warlock: [4, 8, 12, 16], wizard: [4, 8, 12, 16],
}
export const EPIC_BOON_LEVEL = 19
export const SUBCLASS_LEVEL = 3

// ── Tables of the class features ───────────────────────────────────────

const byLevel = (steps: [number, number][]) => (level: number) => steps.reduce((v, [from, n]) => (level >= from ? n : v), 0)
export const RAGES = byLevel([[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]])
export const RAGE_DAMAGE = byLevel([[1, 2], [9, 3], [16, 4]])
export const BARDIC_DIE = byLevel([[1, 6], [5, 8], [10, 10], [15, 12]])
export const CLERIC_CHANNEL = byLevel([[2, 2], [6, 3], [18, 4]])
export const WILD_SHAPE = byLevel([[2, 2], [6, 3], [17, 4]])
export const SECOND_WIND = byLevel([[1, 2], [4, 3], [10, 4]])
export const MARTIAL_ARTS_DIE = byLevel([[1, 6], [5, 8], [11, 10], [17, 12]])
export const UNARMORED_MOVEMENT = byLevel([[2, 10], [6, 15], [10, 20], [14, 25], [18, 30]])
export const FAVORED_ENEMY = byLevel([[1, 2], [5, 3], [9, 4], [13, 5], [17, 6]])
export const INVOCATIONS = byLevel([[1, 1], [2, 3], [5, 5], [7, 6], [9, 7], [12, 8], [15, 9], [18, 10]])
export const METAMAGIC = byLevel([[2, 2], [10, 4], [17, 6]])
/** Sneak Attack: 1d6 at level 1, one more every odd level. */
export const sneakDice = (level: number) => Math.ceil(level / 2)
/** Breath Weapon: 1d10, 2d10 at character level 5, 3d10 at 11, 4d10 at 17. */
export const BREATH_DICE = byLevel([[1, 1], [5, 2], [11, 3], [17, 4]])

// ── Uses of features and traits ────────────────────────────────────────

export type Recharge = 'short' | 'long'
/** What a use counter needs from the sheet. */
export interface UsesContext { level: number; pb: number; mod: (a: Ability) => number }
export interface UsesDef {
  max: (c: UsesContext) => number
  /** Rest that brings all uses back (short = both rests). */
  recharge: (c: UsesContext) => Recharge
  /** A Short Rest brings back this many uses (Rage, Channel Divinity, Wild Shape, Second Wind). */
  shortRegain?: number
  /** A pool of points (Lay On Hands): typed, not pips. */
  pool?: boolean
}
const long = () => 'long' as const
const short = () => 'short' as const
const one = () => 1
const atLeastOne = (a: Ability) => (c: UsesContext) => Math.max(1, c.mod(a))

/** Counters of class features, species traits and feats (key = text key). */
export const USES: Record<string, UsesDef> = {
  'barbarian.rage': { max: (c) => RAGES(c.level), recharge: long, shortRegain: 1 },
  'bard.bardicInspiration': { max: atLeastOne('cha'), recharge: (c) => (c.level >= 5 ? 'short' : 'long') },
  'cleric.channelDivinity': { max: (c) => CLERIC_CHANNEL(c.level), recharge: long, shortRegain: 1 },
  'cleric.divineIntervention': { max: one, recharge: long },
  'druid.wildShape': { max: (c) => WILD_SHAPE(c.level), recharge: long, shortRegain: 1 },
  'druid.naturalRecovery': { max: one, recharge: long },
  'fighter.secondWind': { max: (c) => SECOND_WIND(c.level), recharge: long, shortRegain: 1 },
  'fighter.actionSurge': { max: (c) => (c.level >= 17 ? 2 : 1), recharge: short },
  'fighter.indomitable': { max: (c) => (c.level >= 17 ? 3 : c.level >= 13 ? 2 : 1), recharge: long },
  'monk.monksFocus': { max: (c) => c.level, recharge: short },
  'monk.uncannyMetabolism': { max: one, recharge: long },
  'monk.wholenessOfBody': { max: atLeastOne('wis'), recharge: long },
  'paladin.layOnHands': { max: (c) => 5 * c.level, recharge: long, pool: true },
  'paladin.channelDivinity': { max: (c) => (c.level >= 11 ? 3 : 2), recharge: long, shortRegain: 1 },
  'paladin.faithfulSteed': { max: one, recharge: long },
  'paladin.holyNimbus': { max: one, recharge: long },
  'ranger.favoredEnemy': { max: (c) => FAVORED_ENEMY(c.level), recharge: long },
  'ranger.tireless': { max: atLeastOne('wis'), recharge: long },
  'rogue.strokeOfLuck': { max: one, recharge: short },
  'sorcerer.innateSorcery': { max: () => 2, recharge: long },
  'sorcerer.fontOfMagic': { max: (c) => c.level, recharge: long },
  'sorcerer.sorcerousRestoration': { max: one, recharge: long },
  'warlock.magicalCunning': { max: one, recharge: long },
  'warlock.contactPatron': { max: one, recharge: long },
  'warlock.darkOnesOwnLuck': { max: atLeastOne('cha'), recharge: long },
  'warlock.hurlThroughHell': { max: one, recharge: long },
  'wizard.arcaneRecovery': { max: one, recharge: long },
  'trait.dragonborn.breathWeapon': { max: (c) => c.pb, recharge: long },
  'trait.dragonborn.draconicFlight': { max: one, recharge: long },
  'trait.dwarf.stonecunning': { max: (c) => c.pb, recharge: long },
  'trait.goliath.giantAncestry': { max: (c) => c.pb, recharge: long },
  'trait.goliath.largeForm': { max: one, recharge: long },
  'trait.orc.adrenalineRush': { max: (c) => c.pb, recharge: short },
  'trait.orc.relentlessEndurance': { max: one, recharge: long },
  'feat.boonOfFate': { max: one, recharge: short },
}
/** Traits whose use starts at a character level. */
export const TRAIT_LEVEL: Record<string, number> = { 'trait.dragonborn.draconicFlight': 5, 'trait.goliath.largeForm': 5 }

// ── Choices asked by features ──────────────────────────────────────────

/** Fighting Style feats; Paladin and Ranger may take a cantrip option instead. */
export const FIGHTING_STYLES = ['archery', 'defense', 'greatWeaponFighting', 'twoWeaponFighting'] as const
export type FightingStyle = (typeof FIGHTING_STYLES)[number]

export const METAMAGIC_KEYS = ['carefulSpell', 'distantSpell', 'empoweredSpell', 'extendedSpell', 'heightenedSpell', 'quickenedSpell', 'seekingSpell', 'subtleSpell', 'transmutedSpell', 'twinnedSpell'] as const

/** Eldritch Invocations: Warlock level needed and invocation needed (Eldritch Invocation Options). */
export const INVOCATION_REQS: Record<string, { level: number; needs?: string; repeatable?: boolean }> = {
  agonizingBlast: { level: 2, repeatable: true }, armorOfShadows: { level: 1 }, ascendantStep: { level: 5 }, devilsSight: { level: 2 },
  devouringBlade: { level: 12, needs: 'thirstingBlade' }, eldritchMind: { level: 1 }, eldritchSmite: { level: 5, needs: 'pactOfTheBlade' },
  eldritchSpear: { level: 2, repeatable: true }, fiendishVigor: { level: 2 }, gazeOfTwoMinds: { level: 5 }, giftOfTheDepths: { level: 5 },
  giftOfTheProtectors: { level: 9, needs: 'pactOfTheTome' }, investmentOfTheChainMaster: { level: 5, needs: 'pactOfTheChain' },
  lessonsOfTheFirstOnes: { level: 2, repeatable: true }, lifedrinker: { level: 9, needs: 'pactOfTheBlade' }, maskOfManyFaces: { level: 2 },
  masterOfMyriadForms: { level: 5 }, mistyVisions: { level: 2 }, oneWithShadows: { level: 5 }, otherworldlyLeap: { level: 2 },
  pactOfTheBlade: { level: 1 }, pactOfTheChain: { level: 1 }, pactOfTheTome: { level: 1 }, repellingBlast: { level: 2, repeatable: true },
  thirstingBlade: { level: 5, needs: 'pactOfTheBlade' }, visionsOfDistantRealms: { level: 9 }, whispersOfTheGrave: { level: 7 }, witchSight: { level: 15 },
}

/**
 * A choice a feature asks for, when it is gained.
 * - pick: N options among keys (their names and texts in i18n `options.<group>.<key>` or texts/*.json);
 * - skills: N skill proficiencies (among a list, or any); expertise: N proficient skills without Expertise;
 * - languages: N languages; style: a Fighting Style feat (or the class's cantrip option).
 */
export type ChoiceDef =
  | { kind: 'pick'; group: string; options: readonly string[]; count: number }
  | { kind: 'skills'; count: number; from?: readonly Skill[] }
  | { kind: 'expertise'; count: number; from?: readonly Skill[] }
  | { kind: 'languages'; count: number }
  | { kind: 'style'; alt?: string }

const DAMAGE_DRAGON = ['acid', 'cold', 'fire', 'lightning', 'poison'] as const

/**
 * Choices of class features by key, and the level a repeated one comes back ("bard.expertise@9").
 * Weapon Mastery is chosen on the sheet (weapons), spells come with the spells (lot 7d).
 */
export function featureChoices(classKey: ClassKey, level: number): { key: string; def: ChoiceDef }[] {
  const c: { key: string; def: ChoiceDef }[] = []
  const at = (lv: number, key: string, def: ChoiceDef) => { if (level === lv) c.push({ key, def }) }
  switch (classKey) {
    case 'barbarian':
      at(3, 'barbarian.primalKnowledge', { kind: 'skills', count: 1, from: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'] })
      break
    case 'bard':
      at(2, 'bard.expertise@2', { kind: 'expertise', count: 2 })
      at(3, 'bard.bonusProficiencies', { kind: 'skills', count: 3 })
      at(9, 'bard.expertise@9', { kind: 'expertise', count: 2 })
      break
    case 'cleric':
      at(1, 'cleric.divineOrder', { kind: 'pick', group: 'divineOrder', options: ['protector', 'thaumaturge'], count: 1 })
      at(7, 'cleric.blessedStrikes', { kind: 'pick', group: 'blessedStrikes', options: ['divineStrike', 'potentSpellcasting'], count: 1 })
      break
    case 'druid':
      at(1, 'druid.primalOrder', { kind: 'pick', group: 'primalOrder', options: ['magician', 'warden'], count: 1 })
      at(7, 'druid.elementalFury', { kind: 'pick', group: 'elementalFury', options: ['potentSpellcasting', 'primalStrike'], count: 1 })
      break
    case 'fighter':
      at(1, 'fighter.fightingStyle', { kind: 'style' })
      at(7, 'fighter.additionalFightingStyle', { kind: 'style' })
      break
    case 'paladin':
      at(2, 'paladin.fightingStyle', { kind: 'style', alt: 'blessedWarrior' })
      break
    case 'ranger':
      at(2, 'ranger.deftExplorer', { kind: 'expertise', count: 1 })
      at(2, 'ranger.deftExplorer.languages', { kind: 'languages', count: 2 })
      at(2, 'ranger.fightingStyle', { kind: 'style', alt: 'druidicWarrior' })
      at(3, 'ranger.huntersPrey', { kind: 'pick', group: 'huntersPrey', options: ['colossusSlayer', 'hordeBreaker'], count: 1 })
      at(7, 'ranger.defensiveTactics', { kind: 'pick', group: 'defensiveTactics', options: ['escapeTheHorde', 'multiattackDefense'], count: 1 })
      at(9, 'ranger.expertise', { kind: 'expertise', count: 2 })
      break
    case 'rogue':
      at(1, 'rogue.expertise@1', { kind: 'expertise', count: 2 })
      at(1, 'rogue.thievesCant', { kind: 'languages', count: 1 })
      at(6, 'rogue.expertise@6', { kind: 'expertise', count: 2 })
      break
    case 'sorcerer':
      if (level === 2 || level === 10 || level === 17) c.push({ key: `sorcerer.metamagic@${level}`, def: { kind: 'pick', group: 'metamagic', options: METAMAGIC_KEYS, count: 2 } })
      at(6, 'sorcerer.elementalAffinity', { kind: 'pick', group: 'damage', options: DAMAGE_DRAGON, count: 1 })
      break
    case 'warlock': {
      const gained = INVOCATIONS(level) - INVOCATIONS(level - 1)
      if (gained > 0) c.push({ key: `warlock.eldritchInvocations@${level}`, def: { kind: 'pick', group: 'invocation', options: Object.keys(INVOCATION_REQS), count: gained } })
      break
    }
    case 'wizard':
      at(2, 'wizard.scholar', { kind: 'expertise', count: 1, from: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'] })
      break
    case 'monk':
      break
  }
  return c
}

/** Choices a feature lets change at each rest, made on its card (type of land, Fiendish Resilience's damage type). */
export const CARD_PICKS: Record<string, { group: string; options: readonly string[] }> = {
  'druid.circleOfTheLandSpells': { group: 'land', options: ['arid', 'polar', 'temperate', 'tropical'] },
  'warlock.fiendishResilience': { group: 'damage', options: ['acid', 'bludgeoning', 'cold', 'fire', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'] },
}

/** All the options picked for a feature, whatever the level (repeated choices are "key@level"). */
export function picked(choices: Record<string, string[]>, key: string): string[] {
  return Object.entries(choices).filter(([k]) => k === key || k.startsWith(`${key}@`)).flatMap(([, v]) => v)
}

// ── Feats (Feats, "Feat Descriptions") ─────────────────────────────────

export type FeatCategory = 'origin' | 'general' | 'fightingStyle' | 'epic'
export interface FeatData {
  cat: FeatCategory
  /** Character level needed. */
  level?: number
  repeatable?: boolean
  /** Ability Score Increase of the feat (+1, to 20 or to 30 for an Epic Boon). */
  asi?: readonly Ability[] | 'any'
}
export const FEATS = {
  alert: { cat: 'origin' },
  magicInitiate: { cat: 'origin', repeatable: true },
  savageAttacker: { cat: 'origin' },
  skilled: { cat: 'origin', repeatable: true },
  abilityScoreImprovement: { cat: 'general', level: 4, repeatable: true },
  grappler: { cat: 'general', level: 4, asi: ['str', 'dex'] },
  archery: { cat: 'fightingStyle' },
  defense: { cat: 'fightingStyle' },
  greatWeaponFighting: { cat: 'fightingStyle' },
  twoWeaponFighting: { cat: 'fightingStyle' },
  boonOfCombatProwess: { cat: 'epic', level: 19, asi: 'any' },
  boonOfDimensionalTravel: { cat: 'epic', level: 19, asi: 'any' },
  boonOfFate: { cat: 'epic', level: 19, asi: 'any' },
  boonOfIrresistibleOffense: { cat: 'epic', level: 19, asi: ['str', 'dex'] },
  boonOfSpellRecall: { cat: 'epic', level: 19, asi: ['int', 'wis', 'cha'] },
  boonOfTheNightSpirit: { cat: 'epic', level: 19, asi: 'any' },
  boonOfTruesight: { cat: 'epic', level: 19, asi: 'any' },
} as const satisfies Record<string, FeatData>
export type FeatKey = keyof typeof FEATS
export const FEAT_KEYS = Object.keys(FEATS) as FeatKey[]

/** The background's feat (Character Origins). */
export const BACKGROUND_FEAT: Record<BackgroundKey, FeatKey> = { acolyte: 'magicInitiate', criminal: 'alert', sage: 'magicInitiate', soldier: 'savageAttacker' }

// ── Species options (Character Origins, "Species Descriptions") ────────

/** The option a species asks for: Draconic Ancestors, Elven Lineages, Gnomish Lineage, Giant Ancestry, Fiendish Legacies. */
export const SPECIES_OPTIONS: Partial<Record<SpeciesKey, readonly string[]>> = {
  dragonborn: ['black', 'blue', 'brass', 'bronze', 'copper', 'gold', 'green', 'red', 'silver', 'white'],
  elf: ['drow', 'highElf', 'woodElf'],
  gnome: ['forest', 'rock'],
  goliath: ['cloud', 'fire', 'frost', 'hill', 'stone', 'storm'],
  tiefling: ['abyssal', 'chthonic', 'infernal'],
}
/** Damage type of each dragon (Draconic Ancestors table). */
export const DRAGON_DAMAGE: Record<string, string> = {
  black: 'acid', blue: 'lightning', brass: 'fire', bronze: 'lightning', copper: 'acid', gold: 'fire', green: 'poison', red: 'fire', silver: 'cold', white: 'cold',
}
/** Species choices made at creation (skill of Keen Senses or Skillful, Origin feat of Versatile). */
export function speciesChoices(species: SpeciesKey): { key: string; def: ChoiceDef }[] {
  if (species === 'elf') return [{ key: 'trait.elf.keenSenses', def: { kind: 'skills', count: 1, from: ['insight', 'perception', 'survival'] } }]
  if (species === 'human') return [{ key: 'trait.human.skillful', def: { kind: 'skills', count: 1 } }]
  return []
}

// ── Languages (Character Creation, "Choose Languages") ─────────────────

export const STANDARD_LANGUAGES = ['commonSign', 'draconic', 'dwarvish', 'elvish', 'giant', 'gnomish', 'goblin', 'halfling', 'orc'] as const
export const RARE_LANGUAGES = ['abyssal', 'celestial', 'deepSpeech', 'druidic', 'infernal', 'primordial', 'sylvan', 'thievesCant', 'undercommon'] as const
export const LANGUAGES = ['common', ...STANDARD_LANGUAGES, ...RARE_LANGUAGES] as const

// ── Ability scores (Character Creation, "Step 3") ──────────────────────

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8]
/** Standard Array by Class table (Str, Dex, Con, Int, Wis, Cha). */
export const ARRAY_BY_CLASS: Record<ClassKey, number[]> = {
  barbarian: [15, 13, 14, 10, 12, 8], bard: [8, 14, 12, 13, 10, 15], cleric: [14, 8, 13, 10, 15, 12], druid: [8, 12, 14, 13, 15, 10],
  fighter: [15, 14, 13, 8, 10, 12], monk: [12, 15, 13, 10, 14, 8], paladin: [15, 10, 13, 8, 12, 14], ranger: [12, 15, 13, 8, 14, 10],
  rogue: [12, 15, 13, 14, 10, 8], sorcerer: [10, 13, 14, 8, 12, 15], warlock: [8, 14, 13, 12, 10, 15], wizard: [8, 12, 13, 15, 14, 10],
}
/** Ability Score Point Costs table: 27 points, scores 8 to 15. */
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 }
export const POINT_BUDGET = 27

// ── Starting equipment (Core traits tables; Background Descriptions) ───

export type GearKey =
  | 'explorersPack' | 'entertainersPack' | 'priestsPack' | 'dungeoneersPack' | 'burglarsPack' | 'scholarsPack'
  | 'musicalInstrument' | 'holySymbol' | 'herbalismKit' | 'arcaneFocusCrystal' | 'arcaneFocusOrb' | 'druidicFocusMistletoe'
  | 'bookOccult' | 'robe' | 'spellbook' | 'artisanOrInstrument' | 'thievesTools' | 'arrows' | 'quiver' | 'calligraphersSupplies'
  | 'bookPrayers' | 'parchment' | 'crowbar' | 'pouch' | 'travelersClothes' | 'bookHistory' | 'gamingSet' | 'healersKit'
/** A piece of starting equipment: weapon (focus = it is also a Spellcasting Focus), armor, Shield, gear, coins. */
export type Gear =
  | { w: WeaponKey; n?: number; focus?: 'druidic' | 'arcane' }
  | { a: ArmorKey }
  | { shield: true }
  | { g: GearKey; n?: number }
  | { gp: number }

export const CLASS_EQUIPMENT: Record<ClassKey, Gear[][]> = {
  barbarian: [[{ w: 'greataxe' }, { w: 'handaxe', n: 4 }, { g: 'explorersPack' }, { gp: 15 }], [{ gp: 75 }]],
  bard: [[{ a: 'leather' }, { w: 'dagger', n: 2 }, { g: 'musicalInstrument' }, { g: 'entertainersPack' }, { gp: 19 }], [{ gp: 90 }]],
  cleric: [[{ a: 'chainShirt' }, { shield: true }, { w: 'mace' }, { g: 'holySymbol' }, { g: 'priestsPack' }, { gp: 7 }], [{ gp: 110 }]],
  druid: [[{ a: 'leather' }, { shield: true }, { w: 'sickle' }, { w: 'quarterstaff', focus: 'druidic' }, { g: 'explorersPack' }, { g: 'herbalismKit' }, { gp: 9 }], [{ gp: 50 }]],
  fighter: [
    [{ a: 'chainMail' }, { w: 'greatsword' }, { w: 'flail' }, { w: 'javelin', n: 8 }, { g: 'dungeoneersPack' }, { gp: 4 }],
    [{ a: 'studdedLeather' }, { w: 'scimitar' }, { w: 'shortsword' }, { w: 'longbow' }, { g: 'arrows', n: 20 }, { g: 'quiver' }, { g: 'dungeoneersPack' }, { gp: 11 }],
    [{ gp: 155 }],
  ],
  monk: [[{ w: 'spear' }, { w: 'dagger', n: 5 }, { g: 'artisanOrInstrument' }, { g: 'explorersPack' }, { gp: 11 }], [{ gp: 50 }]],
  paladin: [[{ a: 'chainMail' }, { shield: true }, { w: 'longsword' }, { w: 'javelin', n: 6 }, { g: 'holySymbol' }, { g: 'priestsPack' }, { gp: 9 }], [{ gp: 150 }]],
  ranger: [[{ a: 'studdedLeather' }, { w: 'scimitar' }, { w: 'shortsword' }, { w: 'longbow' }, { g: 'arrows', n: 20 }, { g: 'quiver' }, { g: 'druidicFocusMistletoe' }, { g: 'explorersPack' }, { gp: 7 }], [{ gp: 150 }]],
  rogue: [[{ a: 'leather' }, { w: 'dagger', n: 2 }, { w: 'shortsword' }, { w: 'shortbow' }, { g: 'arrows', n: 20 }, { g: 'quiver' }, { g: 'thievesTools' }, { g: 'burglarsPack' }, { gp: 8 }], [{ gp: 100 }]],
  sorcerer: [[{ w: 'spear' }, { w: 'dagger', n: 2 }, { g: 'arcaneFocusCrystal' }, { g: 'dungeoneersPack' }, { gp: 28 }], [{ gp: 50 }]],
  warlock: [[{ a: 'leather' }, { w: 'sickle' }, { w: 'dagger', n: 2 }, { g: 'arcaneFocusOrb' }, { g: 'bookOccult' }, { g: 'scholarsPack' }, { gp: 15 }], [{ gp: 100 }]],
  wizard: [[{ w: 'dagger', n: 2 }, { w: 'quarterstaff', focus: 'arcane' }, { g: 'robe' }, { g: 'spellbook' }, { g: 'scholarsPack' }, { gp: 5 }], [{ gp: 55 }]],
}
export const BACKGROUND_EQUIPMENT: Record<BackgroundKey, Gear[][]> = {
  acolyte: [[{ g: 'calligraphersSupplies' }, { g: 'bookPrayers' }, { g: 'holySymbol' }, { g: 'parchment', n: 10 }, { g: 'robe' }, { gp: 8 }], [{ gp: 50 }]],
  criminal: [[{ w: 'dagger', n: 2 }, { g: 'thievesTools' }, { g: 'crowbar' }, { g: 'pouch', n: 2 }, { g: 'travelersClothes' }, { gp: 16 }], [{ gp: 50 }]],
  sage: [[{ w: 'quarterstaff' }, { g: 'calligraphersSupplies' }, { g: 'bookHistory' }, { g: 'parchment', n: 8 }, { g: 'robe' }, { gp: 8 }], [{ gp: 50 }]],
  soldier: [[{ w: 'spear' }, { w: 'shortbow' }, { g: 'arrows', n: 20 }, { g: 'gamingSet' }, { g: 'healersKit' }, { g: 'quiver' }, { g: 'travelersClothes' }, { gp: 14 }], [{ gp: 50 }]],
}

/** Tool proficiencies of each class (Core traits tables); the background's is in BACKGROUNDS. */
export const CLASS_TOOLS: Partial<Record<ClassKey, string>> = { bard: 'instruments3', druid: 'herbalism', monk: 'artisanOrInstrument', rogue: 'thieves' }
