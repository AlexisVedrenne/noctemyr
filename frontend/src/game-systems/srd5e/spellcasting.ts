// Spellcasting of the 5E sheet (SRD 5.2.1): how many cantrips and prepared spells the class table allows,
// the spell lists a character prepares from, the spells always prepared (subclass, species, feats, features,
// Eldritch Invocations), how a spell can be cast (slot, Pact Magic, Ritual, without a slot) and what it rolls.
// Same counts as the server (Srd5eGameSystem.Spellcasting), which trims the stored lists.
import { CLASSES, type Ability, type ClassKey } from './data'
import { FAVORED_ENEMY } from './progression'
import { SPELLS, spellOf, type SpellKey, type SpellMeta } from './spells'
import { abilityMod, choiceOf, featuresOf, hasFeature, pactSlots, spellAbility, spellSlots } from './rules'
import type { Srd5eSheet } from './types'

const table = (s: string) => s.split(' ').map(Number)

/** Cantrips column of the class tables. */
export const CANTRIPS: Partial<Record<ClassKey, number[]>> = {
  bard: table('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'),
  cleric: table('3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5'),
  druid: table('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'),
  sorcerer: table('4 4 4 5 5 5 5 5 5 6 6 6 6 6 6 6 6 6 6 6'),
  warlock: table('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'),
  wizard: table('3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5'),
}
/** Prepared Spells column of the class tables (level 1+ spells). */
export const PREPARED: Partial<Record<ClassKey, number[]>> = {
  bard: table('4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22'),
  cleric: table('4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22'),
  druid: table('4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22'),
  paladin: table('2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15'),
  ranger: table('2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15'),
  sorcerer: table('2 4 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22'),
  warlock: table('2 3 4 5 6 7 8 9 10 10 11 11 12 12 13 13 14 14 15 15'),
  wizard: table('4 5 6 7 9 10 11 12 14 15 16 16 17 18 19 21 22 23 24 25'),
}

/** Classes that change their whole list after a Long Rest; the others change one spell when they gain a level. */
export const CHANGE_ON_LONG_REST: readonly ClassKey[] = ['cleric', 'druid', 'paladin', 'wizard']

/** Thaumaturge (Cleric) and Magician (Druid): one extra cantrip. */
export function cantripLimit(s: Srd5eSheet): number {
  const base = CANTRIPS[s.classKey]?.[s.level - 1] ?? 0
  const extra = (s.classKey === 'cleric' && choiceOf(s, 'cleric.divineOrder').includes('thaumaturge'))
    || (s.classKey === 'druid' && choiceOf(s, 'druid.primalOrder').includes('magician')) ? 1 : 0
  return base + extra
}
export const preparedLimit = (s: Srd5eSheet) => PREPARED[s.classKey]?.[s.level - 1] ?? 0
/** Spellbook: six level 1 spells, then two per Wizard level (more can be copied, at a cost). */
export const spellbookFree = (s: Srd5eSheet) => (s.classKey === 'wizard' ? 6 + 2 * (s.level - 1) : 0)

/** Highest spell level the class has slots for (Pact Magic: the slot level). */
export function maxSpellLevel(s: Srd5eSheet): number {
  const pact = pactSlots(s)
  if (pact) return pact.level
  const slots = spellSlots(s)
  let max = 0
  slots.forEach((n, i) => { if (n > 0) max = i + 1 })
  return max
}
/** Warlock spells of level 6 to 9 come from Mystic Arcanum only. */
export const arcanumLevels = (s: Srd5eSheet) => (s.classKey === 'warlock' ? [6, 7, 8, 9].filter((l) => s.level >= 2 * l - 1) : [])

/** Spell lists the class prepares from: Magical Secrets (Bard 10) adds the Cleric, Druid and Wizard lists. */
export function classLists(s: Srd5eSheet): ClassKey[] {
  if (s.classKey === 'bard' && s.level >= 10) return ['bard', 'cleric', 'druid', 'wizard']
  return [s.classKey]
}
export const onLists = (m: SpellMeta, lists: readonly ClassKey[]) => m.c.some((c) => lists.includes(c))

/** Spells the class may take as cantrips / prepared spells (Wizard: from the spellbook). */
export function canPrepare(s: Srd5eSheet, key: string): boolean {
  const m = spellOf(key)
  if (!m || !onLists(m, classLists(s)) || m.l === 0 || m.l > maxSpellLevel(s)) return false
  return s.classKey !== 'wizard' || s.spellbook.includes(key)
}
export function canKnowCantrip(s: Srd5eSheet, key: string): boolean {
  const m = spellOf(key)
  // Magical Secrets is about prepared spells: cantrips stay on the class's own list.
  return !!m && m.l === 0 && m.c.includes(s.classKey)
}
export function canWriteInBook(s: Srd5eSheet, key: string): boolean {
  const m = spellOf(key)
  return s.classKey === 'wizard' && !!m && m.l > 0 && m.c.includes('wizard') && m.l <= maxSpellLevel(s)
}

// ── Spells always prepared ─────────────────────────────────────────────

/** How a spell given by a feature is cast without a slot: once per rest, N times, or at will. */
export interface FreeCast { id: string; max: number; recharge: 'long' | 'short' | 'will'; atLevel?: number }
export interface Granted {
  key: SpellKey
  /** Text key of what gives it (feature, trait, feat, invocation), or an i18n key under "spells.src.". */
  src: string
  ability: Ability
  free?: FreeCast
}

const SUB_SPELLS: Partial<Record<ClassKey, { src: string; table: [number, SpellKey[]][] }>> = {
  cleric: { src: 'cleric.lifeDomainSpells', table: [[3, ['aid', 'bless', 'cureWounds', 'lesserRestoration']], [5, ['massHealingWord', 'revivify']], [7, ['auraOfLife', 'deathWard']], [9, ['greaterRestoration', 'massCureWounds']]] },
  paladin: { src: 'paladin.oathOfDevotionSpells', table: [[3, ['protectionFromEvilAndGood', 'shieldOfFaith']], [5, ['aid', 'zoneOfTruth']], [9, ['beaconOfHope', 'dispelMagic']], [13, ['freedomOfMovement', 'guardianOfFaith']], [17, ['commune', 'flameStrike']]] },
  sorcerer: { src: 'sorcerer.draconicSpells', table: [[3, ['alterSelf', 'chromaticOrb', 'command', 'dragonsBreath']], [5, ['fear', 'fly']], [7, ['arcaneEye', 'charmMonster']], [9, ['legendLore', 'summonDragon']]] },
  warlock: { src: 'warlock.fiendSpells', table: [[3, ['burningHands', 'command', 'scorchingRay', 'suggestion']], [5, ['fireball', 'stinkingCloud']], [7, ['fireShield', 'wallOfFire']], [9, ['geas', 'insectPlague']]] },
}
/** Circle of the Land: the land chosen at the last Long Rest (Druid levels 3, 5, 7, 9). */
const LAND_SPELLS: Record<string, SpellKey[][]> = {
  arid: [['blur', 'burningHands', 'fireBolt'], ['fireball'], ['blight'], ['wallOfStone']],
  polar: [['fogCloud', 'holdPerson', 'rayOfFrost'], ['sleetStorm'], ['iceStorm'], ['coneOfCold']],
  temperate: [['mistyStep', 'shockingGrasp', 'sleep'], ['lightningBolt'], ['freedomOfMovement'], ['treeStride']],
  tropical: [['acidSplash', 'rayOfSickness', 'web'], ['stinkingCloud'], ['polymorph'], ['insectPlague']],
}
/** Elven Lineages and Fiendish Legacies: cantrip at level 1, spells at character levels 3 and 5. */
const LINEAGE_SPELLS: Record<string, [SpellKey, SpellKey, SpellKey]> = {
  drow: ['dancingLights', 'faerieFire', 'darkness'],
  highElf: ['prestidigitation', 'detectMagic', 'mistyStep'],
  woodElf: ['druidcraft', 'longstrider', 'passWithoutTrace'],
  abyssal: ['poisonSpray', 'rayOfSickness', 'holdPerson'],
  chthonic: ['chillTouch', 'falseLife', 'rayOfEnfeeblement'],
  infernal: ['fireBolt', 'hellishRebuke', 'darkness'],
}
/** Eldritch Invocations that let the Warlock cast a spell without a slot. */
const INVOCATION_SPELLS: Record<string, { key: SpellKey; recharge: 'will' | 'long' }> = {
  armorOfShadows: { key: 'mageArmor', recharge: 'will' }, ascendantStep: { key: 'levitate', recharge: 'will' },
  fiendishVigor: { key: 'falseLife', recharge: 'will' }, maskOfManyFaces: { key: 'disguiseSelf', recharge: 'will' },
  masterOfMyriadForms: { key: 'alterSelf', recharge: 'will' }, mistyVisions: { key: 'silentImage', recharge: 'will' },
  oneWithShadows: { key: 'invisibility', recharge: 'will' }, otherworldlyLeap: { key: 'jump', recharge: 'will' },
  visionsOfDistantRealms: { key: 'arcaneEye', recharge: 'will' }, whispersOfTheGrave: { key: 'speakWithDead', recharge: 'will' },
  pactOfTheChain: { key: 'findFamiliar', recharge: 'will' }, giftOfTheDepths: { key: 'waterBreathing', recharge: 'long' },
}
export const MENTAL: readonly Ability[] = ['int', 'wis', 'cha']

/** Spellcasting ability chosen for a trait or a feat (Int, Wis or Cha); by default the class's, else the best. */
export function chosenAbility(s: Srd5eSheet, choiceKey: string): Ability {
  const c = choiceOf(s, choiceKey)[0] as Ability | undefined
  if (c && MENTAL.includes(c)) return c
  const own = spellAbility(s)
  if (own) return own
  return [...MENTAL].sort((a, b) => abilityMod(s, b) - abilityMod(s, a))[0]!
}

/** A Magic Initiate feat: from the background (list fixed by it) or taken with Versatile (list chosen). */
export interface InitiateFeat { id: string; list: ClassKey | null }
export function initiateFeats(s: Srd5eSheet): InitiateFeat[] {
  const out: InitiateFeat[] = []
  if (s.backgroundKey === 'acolyte') out.push({ id: 'bg', list: 'cleric' })
  if (s.backgroundKey === 'sage') out.push({ id: 'bg', list: 'wizard' })
  for (const f of s.feats) {
    if (f.key !== 'magicInitiate') continue
    const list = choiceOf(s, `mi.${f.id}.list`)[0] as ClassKey | undefined
    out.push({ id: f.id, list: list && ['cleric', 'druid', 'wizard'].includes(list) ? list : null })
  }
  return out
}

/** Every Eldritch Invocation chosen (they are stored per level gained). */
export const invocationsOf = (s: Srd5eSheet) => (s.classKey === 'warlock' ? choiceOf(s, 'warlock.eldritchInvocations') : [])

/** The spells a character always has prepared, with what gives them and how they are cast without a slot. */
export function grantedSpells(s: Srd5eSheet): Granted[] {
  const out: Granted[] = []
  const own = spellAbility(s) ?? 'cha'
  const add = (key: string, src: string, ability: Ability, free?: FreeCast) => {
    if (!spellOf(key) || out.some((g) => g.key === key && g.src === src)) return
    out.push({ key: key as SpellKey, src, ability, ...(free ? { free } : {}) })
  }
  const once = (key: string, recharge: 'long' | 'short' = 'long', max = 1): FreeCast => ({ id: `spell:${key}`, max, recharge })
  // Spells picked for a feature: only those it allows (list, level), as many as it gives.
  const rules = new Map(spellPicks(s).map((p) => [p.key, p]))
  const pickedSpells = (key: string) => {
    const p = rules.get(key)
    return p ? choiceOf(s, key).filter((k) => { const m = spellOf(k); return !!m && p.allowed(m) }).slice(0, p.count) : []
  }

  // Subclass of the SRD
  const sub = SUB_SPELLS[s.classKey]
  if (sub && s.subclass) for (const [lvl, keys] of sub.table) if (s.level >= lvl) keys.forEach((k) => add(k, sub.src, own))
  if (s.classKey === 'druid' && s.subclass && s.level >= 3) {
    const land = LAND_SPELLS[choiceOf(s, 'druid.circleOfTheLandSpells')[0] ?? '']
    if (land) [3, 5, 7, 9].forEach((lvl, i) => { if (s.level >= lvl) land[i]!.forEach((k) => add(k, 'druid.circleOfTheLandSpells', own)) })
  }
  // Class features
  if (hasFeature(s, 'druid.druidic')) add('speakWithAnimals', 'druid.druidic', own)
  if (hasFeature(s, 'paladin.paladinsSmite')) add('divineSmite', 'paladin.paladinsSmite', own, once('divineSmite'))
  if (hasFeature(s, 'ranger.favoredEnemy')) add('huntersMark', 'ranger.favoredEnemy', own, { id: 'ranger.favoredEnemy', max: FAVORED_ENEMY(s.level), recharge: 'long' })
  if (s.classKey === 'paladin' && choiceOf(s, 'paladin.fightingStyle').includes('blessedWarrior')) pickedSpells('spells.blessedWarrior').forEach((k) => add(k, 'opt.style.blessedWarrior', 'cha'))
  if (s.classKey === 'ranger' && choiceOf(s, 'ranger.fightingStyle').includes('druidicWarrior')) pickedSpells('spells.druidicWarrior').forEach((k) => add(k, 'opt.style.druidicWarrior', 'wis'))
  if (s.classKey === 'bard' && s.subclass && s.level >= 6) pickedSpells('spells.magicalDiscoveries').forEach((k) => add(k, 'bard.magicalDiscoveries', own))
  if (s.classKey === 'warlock') {
    for (const inv of invocationsOf(s)) {
      const g = INVOCATION_SPELLS[inv]
      if (g) add(g.key, `invocation.${inv}`, own, g.recharge === 'will' ? { id: `spell:${g.key}`, max: 0, recharge: 'will' } : once(g.key))
    }
    if (invocationsOf(s).includes('pactOfTheTome')) {
      pickedSpells('spells.bookOfShadows').forEach((k) => add(k, 'invocation.pactOfTheTome', own))
    }
    pickedSpells('spells.mysticArcanum')
      .forEach((k) => add(k, 'warlock.mysticArcanum', own, once(k)))
  }
  if (hasFeature(s, 'wizard.spellMastery')) pickedSpells('spells.spellMastery').forEach((k) => add(k, 'wizard.spellMastery', own, { id: `spell:${k}`, max: 0, recharge: 'will', atLevel: spellOf(k)?.l ?? 1 }))
  if (hasFeature(s, 'wizard.signatureSpells')) pickedSpells('spells.signatureSpells').forEach((k) => add(k, 'wizard.signatureSpells', own, { ...once(k, 'short'), atLevel: 3 }))
  // Species
  const sa = chosenAbility(s, 'species.ability')
  const lineage = s.speciesOption ? LINEAGE_SPELLS[s.speciesOption] : undefined
  if (lineage && (s.speciesKey === 'elf' || s.speciesKey === 'tiefling')) {
    const src = s.speciesKey === 'elf' ? 'trait.elf.elvenLineage' : 'trait.tiefling.fiendishLegacy'
    const cantrip = s.speciesOption === 'highElf' ? (pickedSpells('spells.highElfCantrip')[0] ?? lineage[0]) : lineage[0]
    add(cantrip, src, sa)
    if (s.level >= 3) add(lineage[1], src, sa, once(lineage[1]))
    if (s.level >= 5) add(lineage[2], src, sa, once(lineage[2]))
  }
  if (s.speciesKey === 'tiefling') add('thaumaturgy', 'trait.tiefling.otherworldlyPresence', sa)
  if (s.speciesKey === 'gnome' && s.speciesOption === 'forest') {
    add('minorIllusion', 'trait.gnome.gnomishLineage', sa)
    add('speakWithAnimals', 'trait.gnome.gnomishLineage', sa, { id: 'spell:speakWithAnimals', max: s.proficiencyBonus, recharge: 'long' })
  }
  if (s.speciesKey === 'gnome' && s.speciesOption === 'rock') { add('mending', 'trait.gnome.gnomishLineage', sa); add('prestidigitation', 'trait.gnome.gnomishLineage', sa) }
  // Magic Initiate
  for (const f of initiateFeats(s)) {
    const ab = chosenAbility(s, `mi.${f.id}.ability`)
    pickedSpells(`mi.${f.id}.cantrips`).forEach((k) => add(k, 'feat.magicInitiate', ab))
    const spell = pickedSpells(`mi.${f.id}.spell`)[0]
    if (spell) add(spell, 'feat.magicInitiate', ab, { id: `spell:mi.${f.id}`, max: 1, recharge: 'long' })
  }
  return out
}

/** A free cast's recharge, for the rests (keys "spell:…" are not in USES). */
export function freeCastRecharge(s: Srd5eSheet, id: string): 'long' | 'short' | null {
  const g = grantedSpells(s).find((x) => x.free?.id === id)
  return g?.free && g.free.recharge !== 'will' ? g.free.recharge : null
}

// ── Choices of spells asked by features (picked in the spell manager) ──

export interface SpellPick {
  /** Key in sheet.choices. */
  key: string
  /** Title: text key (feature / trait / feat) or i18n key. */
  title: string
  count: number
  allowed: (m: SpellMeta) => boolean
}
export function spellPicks(s: Srd5eSheet): SpellPick[] {
  const out: SpellPick[] = []
  const max = maxSpellLevel(s)
  const fromLists = (lists: ClassKey[]) => (m: SpellMeta) => onLists(m, lists)
  if (s.classKey === 'paladin' && choiceOf(s, 'paladin.fightingStyle').includes('blessedWarrior')) out.push({ key: 'spells.blessedWarrior', title: 'opt.style.blessedWarrior', count: 2, allowed: (m) => m.l === 0 && m.c.includes('cleric') })
  if (s.classKey === 'ranger' && choiceOf(s, 'ranger.fightingStyle').includes('druidicWarrior')) out.push({ key: 'spells.druidicWarrior', title: 'opt.style.druidicWarrior', count: 2, allowed: (m) => m.l === 0 && m.c.includes('druid') })
  if (s.classKey === 'bard' && s.subclass && s.level >= 6) out.push({ key: 'spells.magicalDiscoveries', title: 'bard.magicalDiscoveries', count: 2, allowed: (m) => fromLists(['cleric', 'druid', 'wizard'])(m) && m.l <= max })
  if (s.classKey === 'warlock' && invocationsOf(s).includes('pactOfTheTome')) {
    out.push({ key: 'spells.bookOfShadows', title: 'invocation.pactOfTheTome', count: 5, allowed: (m) => m.l === 0 || (m.l === 1 && !!m.r) })
  }
  const arc = arcanumLevels(s)
  if (arc.length) out.push({ key: 'spells.mysticArcanum', title: 'warlock.mysticArcanum', count: arc.length, allowed: (m) => arc.includes(m.l) && m.c.includes('warlock') })
  if (hasFeature(s, 'wizard.spellMastery')) out.push({ key: 'spells.spellMastery', title: 'wizard.spellMastery', count: 2, allowed: (m) => (m.l === 1 || m.l === 2) && m.t === 'action' && s.spellbook.includes(keyOf(m)) })
  if (hasFeature(s, 'wizard.signatureSpells')) out.push({ key: 'spells.signatureSpells', title: 'wizard.signatureSpells', count: 2, allowed: (m) => m.l === 3 && s.spellbook.includes(keyOf(m)) })
  if (s.speciesKey === 'elf' && s.speciesOption === 'highElf') out.push({ key: 'spells.highElfCantrip', title: 'trait.elf.elvenLineage', count: 1, allowed: (m) => m.l === 0 && m.c.includes('wizard') })
  for (const f of initiateFeats(s)) {
    if (!f.list) continue
    const list = f.list
    out.push({ key: `mi.${f.id}.cantrips`, title: 'feat.magicInitiate', count: 2, allowed: (m) => m.l === 0 && m.c.includes(list) })
    out.push({ key: `mi.${f.id}.spell`, title: 'feat.magicInitiate', count: 1, allowed: (m) => m.l === 1 && m.c.includes(list) })
  }
  return out
}
const KEY_OF = new Map(Object.entries(SPELLS).map(([k, m]) => [m as SpellMeta, k]))
const keyOf = (m: SpellMeta) => KEY_OF.get(m) ?? ''

/** Choices of a spellcasting ability asked by traits and feats (Int, Wis or Cha). */
export function abilityPicks(s: Srd5eSheet): { key: string; title: string }[] {
  const out: { key: string; title: string }[] = []
  if ((s.speciesKey === 'elf' || s.speciesKey === 'tiefling' || s.speciesKey === 'gnome') && s.speciesOption) {
    out.push({ key: 'species.ability', title: s.speciesKey === 'elf' ? 'trait.elf.elvenLineage' : s.speciesKey === 'gnome' ? 'trait.gnome.gnomishLineage' : 'trait.tiefling.fiendishLegacy' })
  }
  for (const f of initiateFeats(s)) out.push({ key: `mi.${f.id}.ability`, title: 'feat.magicInitiate' })
  return out
}

// ── Casting ────────────────────────────────────────────────────────────

export type CastWay =
  | { kind: 'cantrip' }
  | { kind: 'slot'; level: number; left: number }
  | { kind: 'pact'; level: number; left: number }
  | { kind: 'ritual' }
  | { kind: 'free'; id: string; left: number; recharge: 'long' | 'short' | 'will'; level: number }

/** The ways a spell on the sheet can be cast now (slots left, Pact Magic, Ritual, without a slot). */
export function castWays(s: Srd5eSheet, key: string, prepared: boolean, granted: Granted[]): CastWay[] {
  const m = spellOf(key)
  if (!m) return []
  if (m.l === 0) return [{ kind: 'cantrip' }]
  const out: CastWay[] = []
  const g = granted.filter((x) => x.key === key)
  const arcanum = g.some((x) => x.src === 'warlock.mysticArcanum')
  for (const x of g) {
    if (!x.free) continue
    const left = x.free.recharge === 'will' ? Infinity : Math.max(0, x.free.max - (s.featureUses[x.free.id] ?? 0))
    if (left > 0) out.push({ kind: 'free', id: x.free.id, left, recharge: x.free.recharge, level: x.free.atLevel ?? m.l })
  }
  if (!arcanum) {
    spellSlots(s).forEach((n, i) => {
      const left = n - Math.min(n, s.spellSlotsUsed[i] ?? 0)
      if (i + 1 >= m.l && left > 0) out.push({ kind: 'slot', level: i + 1, left })
    })
    const pact = pactSlots(s)
    if (pact && pact.level >= m.l && pact.count - s.pactSlotsUsed > 0) out.push({ kind: 'pact', level: pact.level, left: pact.count - s.pactSlotsUsed })
  }
  // Ritual: prepared (or always prepared), or in the spellbook for a Wizard (Ritual Adept).
  if (m.r && (prepared || g.length > 0 || (s.classKey === 'wizard' && s.spellbook.includes(key)))) out.push({ kind: 'ritual' })
  return out
}
export const wayLevel = (m: SpellMeta, w: CastWay) => (w.kind === 'slot' || w.kind === 'pact' || w.kind === 'free' ? w.level : m.l)

/** Cantrip Upgrade step: 1, then 2 / 3 / 4 at character levels 5 / 11 / 17. */
export const cantripTier = (level: number) => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1)

const parseDice = (d: string) => { const m = /^(\d+)d(\d+)(?:\+(\d+))?$/.exec(d); return m ? { n: Number(m[1]), sides: Number(m[2]), plus: Number(m[3] ?? 0) } : null }

/** Darts, rays or beams: Magic Missile, Scorching Ray (one more per slot level), Eldritch Blast (per step). */
export function projectiles(s: Srd5eSheet, m: SpellMeta, level: number): number {
  if (m.nb) return cantripTier(s.level)
  if (m.n) return m.n + (m.un ?? 0) * Math.max(0, level - m.l)
  return 1
}

/** Ability modifier added to a spell's damage by features (Potent Spellcasting, Empowered Evocation, Agonizing Blast). */
function damageModifier(s: Srd5eSheet, key: string, m: SpellMeta, ability: Ability): number {
  let mod = m.dm ? abilityMod(s, ability) : 0
  const ownList = m.c.includes(s.classKey)
  if (m.l === 0 && ownList && ((s.classKey === 'cleric' && choiceOf(s, 'cleric.blessedStrikes').includes('potentSpellcasting'))
    || (s.classKey === 'druid' && choiceOf(s, 'druid.elementalFury').includes('potentSpellcasting')))) mod += abilityMod(s, 'wis')
  if (hasFeature(s, 'wizard.empoweredEvocation') && m.s === 'evocation' && m.c.includes('wizard')) mod += abilityMod(s, 'int')
  if (key === 'eldritchBlast' && invocationsOf(s).includes('agonizingBlast')) mod += abilityMod(s, 'cha')
  return mod
}

export interface SpellRoll { dice: string; type: string | null; perProjectile: boolean }

/** Damage of one cast at a slot level: Cantrip Upgrade, dice per slot level above, modifiers; critical = dice doubled. */
export function spellDamage(s: Srd5eSheet, key: string, m: SpellMeta, level: number, ability: Ability, critical = false): SpellRoll | null {
  if (!m.d) return null
  const base = parseDice(m.d)
  if (!base) return null
  let n = base.n
  if (m.l === 0 && m.cu) n *= cantripTier(s.level)
  const extra = m.u && level > m.l ? parseDice(m.u) : null
  const terms: string[] = []
  const mult = critical ? 2 : 1
  if (extra && extra.sides === base.sides) n += extra.n * (level - m.l)
  terms.push(`${n * mult}d${base.sides}`)
  if (extra && extra.sides !== base.sides) terms.push(`${extra.n * (level - m.l) * mult}d${extra.sides}`)
  const plus = base.plus + damageModifier(s, key, m, ability)
  const dice = terms.join('+') + (plus > 0 ? `+${plus}` : plus < 0 ? `${plus}` : '')
  return { dice, type: m.dt ?? null, perProjectile: projectiles(s, m, level) > 1 }
}

/**
 * Healing of one cast: dice per slot level above, + modifier; Disciple of Life (+2 + slot level when cast with a
 * slot), Supreme Healing (the highest number on each die).
 */
export function spellHealing(s: Srd5eSheet, m: SpellMeta, level: number, ability: Ability, withSlot: boolean): string | null {
  if (!m.h) return null
  const base = parseDice(m.h)
  if (!base) return null
  const extra = m.u && level > m.l ? parseDice(m.u) : null
  const n = base.n + (extra && extra.sides === base.sides ? extra.n * (level - m.l) : 0)
  const life = s.classKey === 'cleric' && s.subclass
  let plus = base.plus + (m.hm ? abilityMod(s, ability) : 0) + (life && s.level >= 3 && withSlot && level > 0 ? 2 + level : 0)
  if (life && s.level >= 17) { plus += n * base.sides; return `${plus}` }
  const dice = `${n}d${base.sides}`
  return dice + (plus > 0 ? `+${plus}` : plus < 0 ? `${plus}` : '')
}

/** Spell save DC and spell attack bonus with an ability (class spells: the class's; traits and feats: the one chosen). */
export const dcWith = (s: Srd5eSheet, a: Ability) => 8 + abilityMod(s, a) + s.proficiencyBonus
export const attackWith = (s: Srd5eSheet, a: Ability) => abilityMod(s, a) + s.proficiencyBonus

/** DC of the Constitution save to keep Concentration after damage: 10 or half the damage, at most 30. */
export const concentrationDc = (damage: number) => Math.min(30, Math.max(10, Math.floor(damage / 2)))

/** The spells shown on the sheet, by level: cantrips, prepared, always prepared (once each). */
export interface SheetSpell { key: SpellKey; m: SpellMeta; prepared: boolean; granted: Granted[] }
export function sheetSpells(s: Srd5eSheet): SheetSpell[] {
  const granted = grantedSpells(s)
  const map = new Map<string, SheetSpell>()
  const put = (key: string, prepared: boolean) => {
    const m = spellOf(key)
    if (!m) return
    const cur = map.get(key)
    if (cur) { cur.prepared ||= prepared; return }
    map.set(key, { key: key as SpellKey, m, prepared, granted: granted.filter((g) => g.key === key) })
  }
  if (spellAbility(s)) {
    s.cantrips.forEach((k) => put(k, true))
    s.prepared.forEach((k) => put(k, true))
  }
  granted.forEach((g) => put(g.key, false))
  return [...map.values()].sort((a, b) => a.m.l - b.m.l)
}

/** Features reached that give spells (for the text shown in the manager). */
export const spellFeatureKeys = (s: Srd5eSheet) => featuresOf(s).map((f) => f.key).filter((k) => /Spells$|Secrets$|Discoveries$|Arcanum$/.test(k))

/** A class with no spellcasting feature yet may still have spells from its species or feats. */
export const isCasterClass = (k: ClassKey) => !!CLASSES[k].spellAbility
