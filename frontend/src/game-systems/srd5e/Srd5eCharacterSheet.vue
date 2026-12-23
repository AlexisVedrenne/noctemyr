<script setup lang="ts">
import { computed, h, onMounted, reactive, ref, watch, type FunctionalComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { saveSheet } from '../core/sheetAccess'
import { useSystemI18n } from '../core/useSystemI18n'
import { ChatStore } from 'src/stores/chat'
import { CampaignStore } from 'src/stores/campaign'
import notify from 'src/plugin/notify'
import { t as tr } from 'src/plugin/i18n'
import { apiErrorMessage } from 'src/plugin/apiError'
import { keptD20 } from 'src/utils/chatRoll'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { useReducedMotion } from 'src/composables/ui/useReducedMotion'
import {
  ABILITIES, ARMORS, ARMOR_KEYS, BACKGROUNDS, BACKGROUND_KEYS, CLASSES, CLASS_KEYS, SKILLS, SKILL_KEYS, SPECIES, SPECIES_KEYS,
  WEAPONS, WEAPON_KEYS, XP_FOR_LEVEL,
  type Ability, type ArmorKey, type ClassKey, type Coin, type Skill, type WeaponKey, type WeaponProperty,
} from './data'
import {
  abilityMod, armorOf, armorTooHeavy, armorUntrained, checkAdvantage, combineMode, critMin, d20Formula, damageFormula, darkvisionOf,
  feetToMeters, hasFeat, hitDiceLeft, initiativeAdvantage, isBackgroundSkill, masteryActive, masteryAllowed, masteryCount, pactSlots,
  parseDamage, passivePerception, saveAdvantage, saveBonus, saveFromFeature, saveProficient, shieldUseless, signed, skillBonus,
  skillLevel, sneakWeapon, speedFeet, spellAbility, spellAttack, spellDc, spellSlots, spellsBlocked, testDisadvantage, toppleDc,
  unarmedStrike, unarmoredKind, usesOf, weaponAbility, weaponAttack, weaponDamage, weaponDisadvantage, weaponProficient, xpForNext,
  type AdvReason, type DamageHand, type DisReason, type RollMode,
} from './rules'
import { SPECIES_OPTIONS, USES, sneakDice } from './progression'
import { useSrdTexts } from './texts'
import Srd5eFeatures from './Srd5eFeatures.vue'
import Srd5eWizard from './Srd5eWizard.vue'
import Srd5eLevelUp from './Srd5eLevelUp.vue'
import Srd5eSpells from './Srd5eSpells.vue'
import Srd5eStatBlock from './Srd5eStatBlock.vue'
import { concentrationDc, freeCastRecharge, grantedSpells } from './spellcasting'
import { parseSheet, type Srd5eAttack, type Srd5eFeature, type Srd5eSheet, type Srd5eWeapon } from './types'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { st } = useSystemI18n('srd5e')
const { locale } = useI18n()
const chatStore = ChatStore()
const campaignStore = CampaignStore()
const { reduced } = useReducedMotion()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const sheet = computed(() => parseSheet(props.sheetData))
const s = sheet

watch(sheet, (v) => {
  emit('summary', { resources: [{ key: 'hp', current: v.pvCurrent, max: v.pvMax, color: 'hp' }] })
}, { immediate: true })

type Tab = 'main' | 'combat' | 'spells' | 'features'
const tab = ref<Tab>('main')
const TABS: { key: Tab; icon: string }[] = [
  { key: 'main', icon: 'mdi-dice-d20-outline' },
  { key: 'combat', icon: 'mdi-sword-cross' },
  { key: 'spells', icon: 'mdi-auto-fix' },
  { key: 'features', icon: 'mdi-script-text-outline' },
]
const cls = computed(() => CLASSES[s.value.classKey])
const canRoll = computed(() => !!props.campaignId)

/** A number in Gloock with its sign in Inter (Gloock's + is too thin to read). */
const Signed: FunctionalComponent<{ v: number }> = (p) => [
  h('span', { class: 'p5-sign' }, p.v < 0 ? '−' : '+'),
  String(Math.abs(p.v)),
]

// ── Saving ────────────────────────────────────────────────────────────

async function patch(fields: Partial<Record<keyof Srd5eSheet, unknown>>) {
  try {
    const sheetData = await saveSheet({ characterId: String(props.characterId), tokenId: props.tokenId }, fields)
    if (sheetData) emit('updated', sheetData)
  } catch (e) { notify.errorNotify(tr('game.characterSheet.saveFailed', { reason: apiErrorMessage(e) })) }
}

// ── Rolls ─────────────────────────────────────────────────────────────

/** Mode chosen at the top of the sheet; Shift = Advantage, Ctrl (Cmd) = Disadvantage for one click. */
const rollMode = ref<RollMode>('normal')
function modeFor(e?: MouseEvent | KeyboardEvent): RollMode {
  if (e?.shiftKey) return 'adv'
  if (e?.ctrlKey || e?.metaKey) return 'dis'
  return rollMode.value
}

async function send(formula: string, label: string): Promise<ChatMessageDto | null> {
  if (!props.campaignId) return null
  return chatStore.sendMessage(`${isMJ.value ? '/sr' : '/r'} ${formula} [${label}]`, props.campaignId, String(props.authorId))
}
/** A line of text to the chat (a GM's stay secret: nothing sent). */
async function say(text: string): Promise<void> {
  if (!props.campaignId || isMJ.value) return
  await chatStore.sendMessage(text, props.campaignId, String(props.authorId))
}

/**
 * A D20 Test: the mode chosen, Disadvantage forced by the rules (Advantage + Disadvantage cancel out),
 * the Exhaustion penalty, the label in the language of who rolls (with the reason of a forced Disadvantage).
 */
function rollD20(e: MouseEvent | KeyboardEvent | undefined, bonus: number, label: string, reasons: DisReason[] = [], adv: AdvReason[] = []) {
  const chosen = modeFor(e)
  const mode = combineMode(chosen, reasons.length > 0, adv.length > 0)
  const advText = adv.map((r) => st(`advReason.${r}`)).join(', ')
  let full = label
  if (reasons.length && (chosen === 'adv' || adv.length)) full = st('roll.cancelled', { label, reasons: [reasonText(reasons), advText].filter(Boolean).join(', ') })
  else if (reasons.length) full = st('roll.forcedDis', { label, reasons: reasonText(reasons) })
  else if (adv.length && chosen === 'dis') full = st('roll.cancelled', { label, reasons: advText })
  else if (adv.length) full = st('rollX.forcedAdv', { label, reasons: advText })
  else if (mode !== 'normal') full = st('roll.modeSuffix', { label, mode: st(`mode.${mode}`) })
  return send(d20Formula(bonus, mode, s.value.exhaustion), full)
}
const reasonText = (reasons: DisReason[]) => reasons.map((r) => st(`disReason.${r}`)).join(', ')
/** Advantage given by a feature or a trait, shown on the row (▲, its reasons on hover). */
const advTitle = (reasons: AdvReason[]) => (reasons.length ? st('advBadge', { reasons: reasons.map((r) => st(`advReason.${r}`)).join(', ') }) : '')

const abilityName = (a: Ability) => st(`abilities.${a}`)
const rollCheck = (e: MouseEvent, a: Ability) =>
  rollD20(e, abilityMod(s.value, a), st('roll.check', { ability: abilityName(a) }), testDisadvantage(s.value, a), checkAdvantage(s.value, a))
const rollSave = (e: MouseEvent, a: Ability) =>
  rollD20(e, saveBonus(s.value, a), st('roll.save', { ability: abilityName(a) }), testDisadvantage(s.value, a), saveAdvantage(s.value, a))
const rollSkill = (e: MouseEvent, k: Skill) =>
  rollD20(e, skillBonus(s.value, k), st('roll.skill', { skill: st(`skills.${k}`), ability: abilityName(SKILLS[k]) }), testDisadvantage(s.value, SKILLS[k], k), checkAdvantage(s.value, SKILLS[k], k))
// The Exhaustion penalty is already in the stored initiative: roll it without taking it off twice. Initiative is a Dexterity check.
const rollInitiative = (e: MouseEvent) =>
  rollD20(e, s.value.initiative + 2 * s.value.exhaustion, st('roll.initiative'), testDisadvantage(s.value, 'dex'), initiativeAdvantage(s.value))
const rollSpellAttack = (e: MouseEvent) => rollD20(e, spellAttack(s.value) ?? 0, st('roll.spellAttack'))
/** Reasons of a forced Disadvantage, shown on the row ("" = none). */
const disTitle = (reasons: DisReason[]) => (reasons.length ? st('disBadge', { reasons: reasonText(reasons) }) : '')

// ── Banner and identity ───────────────────────────────────────────────

/** The glyph on the crest of each class. */
const CLASS_ICONS: Record<ClassKey, string> = {
  barbarian: 'mdi-axe', bard: 'mdi-music', cleric: 'mdi-white-balance-sunny', druid: 'mdi-leaf', fighter: 'mdi-sword-cross',
  monk: 'mdi-hand-back-right', paladin: 'mdi-sword', ranger: 'mdi-bow-arrow', rogue: 'mdi-knife-military',
  sorcerer: 'mdi-fire', warlock: 'mdi-eye', wizard: 'mdi-wizard-hat',
}
const identityOpen = ref(false)
const wizardOpen = ref(false)
const levelUpOpen = ref(false)
const { nameOf } = useSrdTexts()
/** A character never saved opens the guided creation for its player (the GM's creatures don't: button in the banner). */
onMounted(() => { if (props.canEdit && !props.compact && !props.sheetData && !isMJ.value) wizardOpen.value = true })
const speciesOptionList = computed(() => (SPECIES_OPTIONS[s.value.speciesKey] ?? []).map((o) => ({ value: o, label: st(`speciesOpt.${s.value.speciesKey}.${o}`) })))
const subclassName = computed(() => nameOf(`${s.value.classKey}.subclassName`))
const classOptions = computed(() => CLASS_KEYS.map((k) => ({ value: k, label: st(`classes.${k}`) })))
const speciesOptions = computed(() => SPECIES_KEYS.map((k) => ({ value: k, label: st(`species.${k}`) })))
const backgroundOptions = computed(() => BACKGROUND_KEYS.map((k) => ({ value: k, label: st(`backgrounds.${k}`) })))
const backgroundInfo = computed(() => {
  const b = BACKGROUNDS[s.value.backgroundKey]
  return st('backgroundInfo', {
    feat: st(`feats.${b.feat}`), tool: st(`tools.${b.tool}`), abilities: b.abilities.map((a) => st(`abbr.${a}`)).join(', '),
  })
})
const nextXp = computed(() => xpForNext(s.value.level))
/** Share of the way from this level's XP to the next one. */
const xpPercent = computed(() => {
  const next = nextXp.value
  if (next == null) return 100
  const from = XP_FOR_LEVEL[s.value.level - 1] ?? 0
  return Math.max(0, Math.min(100, ((s.value.xp - from) / Math.max(1, next - from)) * 100))
})

// ── Numbers of the top ────────────────────────────────────────────────

const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
function distance(feet: number): string {
  return locale.value === 'fr' ? st('speedValue', { n: numberFormat.value.format(feetToMeters(feet)) }) : st('speedValue', { n: feet })
}
const speed = computed(() => distance(speedFeet(s.value)))
const darkvision = computed(() => darkvisionOf(s.value))
const sizeText = computed(() => st(`sizes.${s.value.size}`))
const acFormula = computed(() => {
  if (s.value.acMode === 'manual') return st('acManual')
  const armor = armorOf(s.value)
  if (armor && s.value.armorKey) return st('acFromArmor', { armor: st(`armors.${s.value.armorKey}`), formula: st(`armorFormula.${armor.category}`, { base: armor.base }) }) + (hasFeat(s.value, 'defense') ? ` + 1 (${nameOf('feat.defense')})` : '')
  return `${st('acUnarmored')} : ${st(`acUnarmoredFormula.${unarmoredKind(s.value)}`)}`
})

// ── Equipment: armor, Shield (Equipment, "Armor") ─────────────────────

const armorOptions = computed(() => [
  { value: null, label: st('noArmor'), caption: '' },
  ...ARMOR_KEYS.map((k) => {
    const a = ARMORS[k]
    const extra = [a.str ? `${st('abbr.str')} ${a.str}` : '', a.stealthDis ? st('armorStealth') : '', weightText(a.weight), costText(a.cost)].filter(Boolean)
    return { value: k, label: st(`armors.${k}`), caption: `${st(`armorCats.${a.category}`)} · ${st('ac')} ${st(`armorFormula.${a.category}`, { base: a.base })} · ${extra.join(' · ')}` }
  }),
])
const setArmor = (key: ArmorKey | null) => patch({ armorKey: key })
/** Warnings of the armor worn: training, Strength, Stealth, Shield. */
const armorWarnings = computed(() => {
  const w: string[] = []
  const armor = armorOf(s.value)
  if (armorUntrained(s.value)) w.push(st('armorUntrained'))
  if (armorTooHeavy(s.value) && armor?.str) w.push(st('armorTooHeavy', { n: armor.str, speed: distance(10) }))
  if (armor?.stealthDis) w.push(st('armorStealth'))
  if (shieldUseless(s.value)) w.push(st('shieldUntrained'))
  return w
})

/** 1 lb = 0.5 kg in the French SRD. */
function weightText(lb: number): string {
  if (!lb) return ''
  return st('weight', { n: numberFormat.value.format(locale.value === 'fr' ? lb / 2 : lb) })
}
const costText = (c: [number, Coin]) => `${numberFormat.value.format(c[0])} ${st(`coinsShort.${c[1]}`)}`
/** "6/18 m" or "20/60 ft." */
function rangeText(r: readonly [number, number]): string {
  return locale.value === 'fr'
    ? `${numberFormat.value.format(feetToMeters(r[0]))}/${st('speedValue', { n: numberFormat.value.format(feetToMeters(r[1])) })}`
    : `${r[0]}/${st('speedValue', { n: r[1] })}`
}

// ── Weapons of the SRD (Equipment, "Weapons") ─────────────────────────

const weaponGroup = (k: WeaponKey) => `${WEAPONS[k].martial ? 'martial' : 'simple'}${WEAPONS[k].ranged ? 'Ranged' : 'Melee'}`
const weaponFilter = ref('')
const weaponOptions = computed(() => {
  const q = weaponFilter.value.trim().toLocaleLowerCase(locale.value)
  return WEAPON_KEYS
    .map((k) => ({ value: k, label: st(`weapons.${k}`), caption: `${st(`weaponGroups.${weaponGroup(k)}`)} · ${WEAPONS[k].damage} ${st(`damageTypes.${WEAPONS[k].type}`)}${weaponProps(k).length ? ` · ${weaponProps(k).map((p) => p.label).join(', ')}` : ''}` }))
    .filter((o) => !q || o.label.toLocaleLowerCase(locale.value).includes(q))
})
function filterWeapons(val: string, update: (fn: () => void) => void) {
  update(() => { weaponFilter.value = val })
}
const addWeapon = (key: WeaponKey | null) => {
  if (!key) return
  void patch({ weapons: [...s.value.weapons, { id: crypto.randomUUID(), key, magic: 0, qty: 1 }] })
}
const removeWeapon = (id: string) => patch({ weapons: s.value.weapons.filter((w) => w.id !== id) })
const setMagic = (id: string, magic: number) => patch({ weapons: s.value.weapons.map((w) => (w.id === id ? { ...w, magic } : w)) })

/** Properties of a weapon as the SRD writes them: "Versatile (1d10)", "Thrown (20/60 ft.)", "Ammunition (80/320 ft.; Arrow)". */
function weaponProps(k: WeaponKey): { key: WeaponProperty; label: string }[] {
  const w: { props: readonly WeaponProperty[]; versatile?: string; range?: readonly [number, number]; ammo?: string; unlessMounted?: boolean } = WEAPONS[k]
  return w.props.map((p) => {
    let label = st(`props.${p}`)
    if (p === 'versatile' && w.versatile) label += ` (${w.versatile})`
    else if (p === 'thrown' && w.range) label += ` (${rangeText(w.range)})`
    else if (p === 'ammunition' && w.range) label += ` (${rangeText(w.range)}${locale.value === 'fr' ? ' ; ' : '; '}${st(`ammo.${w.ammo}`)})`
    else if (p === 'twoHanded' && w.unlessMounted) label += ` (${st('unlessMounted')})`
    return { key: p, label }
  })
}
const weaponMeta = (k: WeaponKey) =>
  [st(`weaponCat.${WEAPONS[k].martial ? 'martial' : 'simple'}`), `${WEAPONS[k].damage} ${st(`damageTypes.${WEAPONS[k].type}`)}`, weightText(WEAPONS[k].weight), costText(WEAPONS[k].cost)]
    .filter(Boolean).join(' · ')

function weaponLabel(w: Srd5eWeapon): string {
  return `${st(`weapons.${w.key}`)}${w.magic ? ` +${w.magic}` : ''}`
}
const critAt = computed(() => critMin(s.value))
const critLabel = (label: string) => (critAt.value < 20 ? st('rollX.critOn', { label, n: critAt.value }) : label)
/** Sneak Attack: its dice, rolled apart (once per turn, Finesse or Ranged weapon); doubled on a Critical Hit. */
async function rollSneak(w: Srd5eWeapon) {
  const n = sneakDice(s.value.level) * (critReady[w.id] ? 2 : 1)
  await send(`${n}d6`, st('rollX.sneak', { name: weaponLabel(w) }))
}
/** Unarmed Strike (always proficient): 1 + Str Bludgeoning, or the Martial Arts die. */
const unarmed = computed(() => unarmedStrike(s.value))
async function rollUnarmed(e: MouseEvent) {
  const msg = await rollD20(e, unarmed.value.attack, critLabel(st('rollX.unarmed')), armorUntrained(s.value) && ['str', 'dex'].includes(unarmed.value.ability) ? ['armor'] : [])
  if (msg) critReady.unarmed = (keptD20(msg) ?? 0) >= critAt.value
}
async function rollUnarmedDamage() {
  const u = unarmed.value
  const crit = !!critReady.unarmed
  critReady.unarmed = false
  const type = st('damageTypes.bludgeoning')
  if (!u.dice) {
    if (props.campaignId) await chatStore.sendMessage(st('roll.flatDamage', { name: st('rollX.unarmed'), n: Math.max(0, 1 + u.modifier), type }), props.campaignId, String(props.authorId))
    return
  }
  await send(damageFormula(u.dice, u.modifier, crit)!, `${st(crit ? 'roll.critDamage' : 'roll.damage', { name: st('rollX.unarmed') })} (${type})`)
}
const unarmedDamageText = computed(() => (unarmed.value.dice ? damageFormula(unarmed.value.dice, unarmed.value.modifier, !!critReady.unarmed)! : `${Math.max(0, 1 + unarmed.value.modifier)}`))
async function rollWeaponAttack(e: MouseEvent, w: Srd5eWeapon) {
  const name = weaponLabel(w)
  const t = props.target
  const label = t ? st('roll.attackOn', { name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name })
  const msg = await rollD20(e, weaponAttack(s.value, w.key, w.magic), critLabel(label), weaponDisadvantage(s.value, w.key))
  if (msg) critReady[w.id] = (keptD20(msg) ?? 0) >= critAt.value
}
/** Damage of a weapon: one hand, two hands (Versatile), or the extra attack of a Light weapon. Critical: dice doubled. */
async function rollWeaponDamage(w: Srd5eWeapon, hand: DamageHand) {
  const crit = !!critReady[w.id]
  const { dice, modifier } = weaponDamage(s.value, w.key, w.magic, hand)
  const name = weaponLabel(w)
  const type = st(`damageTypes.${WEAPONS[w.key].type}`)
  const formula = damageFormula(dice, modifier, crit)
  critReady[w.id] = false
  if (!formula) {
    // No die (Blowgun): a fixed number, said in the chat.
    if (props.campaignId) await chatStore.sendMessage(st('roll.flatDamage', { name, n: Math.max(0, Number(dice) + modifier), type }), props.campaignId, String(props.authorId))
    return
  }
  const key = hand === 'offhand' ? 'roll.offhandDamage' : crit ? 'roll.critDamage' : 'roll.damage'
  await send(formula, `${st(key, { name })} (${type})`)
}
const weaponDamageText = (w: Srd5eWeapon, hand: DamageHand) => {
  const { dice, modifier } = weaponDamage(s.value, w.key, w.magic, hand)
  return damageFormula(dice, modifier, !!critReady[w.id] && hand !== 'offhand') ?? `${Math.max(0, Number(dice) + modifier)}`
}
const weaponHas = (k: WeaponKey, p: WeaponProperty) => (WEAPONS[k].props as readonly WeaponProperty[]).includes(p)

/** Weapon Mastery: kinds chosen among those allowed, up to the count of the class at its level. */
const masteryMax = computed(() => masteryCount(s.value))
function toggleMastery(k: WeaponKey) {
  const list = s.value.masteries.includes(k) ? s.value.masteries.filter((x) => x !== k) : [...s.value.masteries, k]
  if (list.length > masteryMax.value) return
  void patch({ masteries: list })
}
function masteryTip(w: Srd5eWeapon): string {
  const m = WEAPONS[w.key].mastery
  const parts = [st(`masteriesInfo.${m}`)]
  if (!masteryAllowed(s.value, w.key)) parts.push(st('masteryNotAllowed'))
  else if (!s.value.masteries.includes(w.key) && s.value.masteries.length >= masteryMax.value) parts.push(st('masteryFull'))
  parts.push(st('masteryRest'))
  return parts.join(' ')
}
/** The number a mastery needs: Topple's DC, Graze's damage. */
function masteryValue(w: Srd5eWeapon): string {
  const m = WEAPONS[w.key].mastery
  if (m === 'topple') return st('toppleDc', { n: toppleDc(s.value, w.key) })
  if (m === 'graze') return st('grazeDamage', { n: Math.max(0, abilityMod(s.value, weaponAbility(s.value, w.key))) })
  return ''
}

// ── Hit Points ────────────────────────────────────────────────────────

const hpAmount = ref<number | null>(null)
/** Damage: Temporary HP first, a Death Saving Throw failure at 0 HP (same rule as the server's combat). */
async function applyDamage() {
  const amount = Math.max(0, Math.round(hpAmount.value ?? 0))
  if (!amount) return
  const v = s.value
  const absorbed = Math.min(v.hpTemp, amount)
  const rest = amount - absorbed
  const fields: Partial<Record<keyof Srd5eSheet, unknown>> = { hpTemp: v.hpTemp - absorbed, pvCurrent: Math.max(0, v.pvCurrent - rest) }
  if (rest > 0 && v.pvCurrent === 0) fields.deathFailures = rest >= v.pvMax ? 3 : Math.min(3, v.deathFailures + 1)
  else if (rest > 0 && rest - v.pvCurrent >= v.pvMax) fields.deathFailures = 3
  // Concentration: a Constitution save after damage (DC 10 or half the damage, the highest pending), lost at 0 HP.
  if (v.concentration && amount > 0) {
    if (v.pvCurrent - rest <= 0) { fields.concentration = null; fields.concentrationDc = 0 }
    else fields.concentrationDc = Math.max(v.concentrationDc, concentrationDc(amount))
  }
  hpAmount.value = null
  await patch(fields)
}
async function applyHeal() {
  const amount = Math.max(0, Math.round(hpAmount.value ?? 0))
  if (!amount) return
  hpAmount.value = null
  await patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + amount) })
}
const hpPercent = computed(() => (s.value.pvMax > 0 ? Math.min(100, (s.value.pvCurrent / s.value.pvMax) * 100) : 0))
/** Temporary HP drawn at the end of the bar, as a share of the maximum. */
const tempPercent = computed(() => (s.value.pvMax > 0 ? Math.min(30, (s.value.hpTemp / s.value.pvMax) * 100) : 0))
const isDead = computed(() => s.value.deathFailures >= 3 || s.value.exhaustion >= 6)
const isStable = computed(() => s.value.pvCurrent === 0 && s.value.deathSuccesses >= 3 && !isDead.value)
const fixedGain = computed(() => cls.value.hitDie / 2 + 1)

function setHpRoll(index: number, value: number) {
  const rolls = [...s.value.hpRolls]
  while (rolls.length <= index) rolls.push(fixedGain.value)
  rolls[index] = value
  void patch({ hpRolls: rolls })
}

async function spendHitDie() {
  if (hitDiceLeft(s.value) <= 0 || s.value.pvCurrent <= 0) return
  const con = abilityMod(s.value, 'con')
  const msg = await send(`1d${cls.value.hitDie}${con === 0 ? '' : signed(con)}`, st('roll.hitDie'))
  if (msg?.diceTotal == null) return
  // Each die: roll + Con modifier, at least 1 HP (Rules Glossary, "Short Rest").
  const healed = Math.max(1, msg.diceTotal)
  await patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + healed), hitDiceSpent: s.value.hitDiceSpent + 1 })
}

function rechargeFeatures(kinds: ('short' | 'long')[]): Srd5eFeature[] {
  return s.value.features.map((f) => (f.recharge && kinds.includes(f.recharge) ? { ...f, used: 0 } : f))
}
/**
 * Uses of the features after a rest: a "short" one comes back on both rests; a "long" one on a Long Rest,
 * and one use on a Short Rest for those that say so (Rage, Channel Divinity, Wild Shape, Second Wind).
 */
function restUses(kind: 'short' | 'long'): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, spent] of Object.entries(s.value.featureUses)) {
    // Spells cast without a slot (keys "spell:…"): back after a Long Rest (Signature Spells: after a Short one too).
    const free = key.startsWith('spell:') ? freeCastRecharge(s.value, key) : null
    if (free) { if (kind === 'short' && free === 'long') out[key] = spent; continue }
    const u = USES[key] ? usesOf(s.value, key) : null
    if (!u || kind === 'long' || u.recharge === 'short') continue
    const left = Math.max(0, spent - (u.shortRegain ?? 0))
    if (left) out[key] = left
  }
  return out
}
/** Short Rest: Pact Magic slots, feature uses; Tireless: Exhaustion −1. */
async function shortRest() {
  const tireless = s.value.classKey === 'ranger' && s.value.level >= 10
  await patch({
    pactSlotsUsed: 0, features: rechargeFeatures(['short']), featureUses: restUses('short'), raging: false,
    ...(tireless && s.value.exhaustion > 0 ? { exhaustion: s.value.exhaustion - 1 } : {}),
  })
}
/** Long Rest: all HP and Hit Point Dice, spell slots, features; Exhaustion −1; Temporary HP end (Rules Glossary). */
async function longRest() {
  await patch({
    pvCurrent: s.value.pvMax, hpTemp: 0, hitDiceSpent: 0, deathSuccesses: 0, deathFailures: 0,
    exhaustion: Math.max(0, s.value.exhaustion - 1), spellSlotsUsed: Array(9).fill(0), pactSlotsUsed: 0,
    features: rechargeFeatures(['short', 'long']), featureUses: restUses('long'), raging: false,
    // Sleep: Concentration ends (Incapacitated).
    concentration: null, concentrationDc: 0,
    // Resourceful (Human): Heroic Inspiration whenever you finish a Long Rest.
    ...(s.value.speciesKey === 'human' ? { inspiration: true } : {}),
  })
}

/** Death Saving Throw: 10+ success, 1 = two failures, 20 = 1 HP back (Playing the Game, "Death Saving Throws"). */
async function rollDeathSave(e: Event) {
  const msg = await rollD20(e as MouseEvent, 0, st('roll.death'))
  if (!msg || msg.diceTotal == null || !props.campaignId) return
  const die = keptD20(msg)
  const v = s.value
  let text: string
  if (die === 20) {
    await patch({ pvCurrent: 1 })
    text = st('chat.deathNat20')
  } else {
    let successes = v.deathSuccesses
    let failures = v.deathFailures
    if (die === 1) failures = Math.min(3, failures + 2)
    else if (msg.diceTotal >= 10) successes = Math.min(3, successes + 1)
    else failures = Math.min(3, failures + 1)
    await patch({ deathSuccesses: successes, deathFailures: failures })
    text = failures >= 3 ? st('chat.deathDead')
      : successes >= 3 ? st('chat.deathStable')
      : die === 1 ? st('chat.deathNat1', { n: failures })
      : successes > v.deathSuccesses ? st('chat.deathSuccess', { n: successes })
      : st('chat.deathFailure', { n: failures })
  }
  await chatStore.sendMessage(text, props.campaignId, String(props.authorId))
}

/** A click on an Exhaustion notch sets that level; on the current last one, takes it back. */
function setExhaustion(level: number) {
  void patch({ exhaustion: s.value.exhaustion === level ? level - 1 : level })
}
const exhaustionSpeed = computed(() => (locale.value === 'fr' ? numberFormat.value.format(feetToMeters(5 * s.value.exhaustion)) : 5 * s.value.exhaustion))

// ── Abilities and skills ──────────────────────────────────────────────

function setScore(a: Ability, value: number) {
  void patch({ abilities: { [a]: Math.min(30, Math.max(1, Math.round(value))) } })
}
const classSave = (a: Ability) => (cls.value.saves as readonly Ability[]).includes(a) || saveFromFeature(s.value, a)
function toggleExtraSave(a: Ability) {
  if (classSave(a)) return
  const list = s.value.saveProfs.includes(a) ? s.value.saveProfs.filter((x) => x !== a) : [...s.value.saveProfs, a]
  void patch({ saveProfs: list })
}
/** none → proficiency → Expertise → none; a background skill stays at least proficient. */
function cycleSkill(k: Skill) {
  const level = skillLevel(s.value, k)
  const next = level === 2 ? (isBackgroundSkill(s.value, k) ? 1 : 0) : level + 1
  void patch({ skills: { [k]: next } })
}
/**
 * Skills ordered by ability, then by name (as the 2024 sheet): Str, Dex, Int fill the first column
 * (1 + 3 + 5) and Wis, Cha the second (5 + 4), nine rows each.
 */
const orderedSkills = computed(() => [...SKILL_KEYS].sort((a, b) =>
  ABILITIES.indexOf(SKILLS[a]) - ABILITIES.indexOf(SKILLS[b]) || st(`skills.${a}`).localeCompare(st(`skills.${b}`), locale.value)))
function profLabel(level: number, k?: Skill) {
  if (k && level === 1 && isBackgroundSkill(s.value, k)) return st('profBackground')
  return level === 2 ? st('profExpertise') : level === 1 ? st('profOn') : st('profNone')
}
/** The ability under the pointer: its medallion and its skills light up together. */
const hoverAbility = ref<Ability | null>(null)

// ── Attacks ───────────────────────────────────────────────────────────

const emptyAttack = (): Srd5eAttack => ({ id: '', name: '', ability: 'str', proficient: true, bonus: 0, damage: '1d6', damageType: '', addModifier: true })
const attackDraft = reactive<Srd5eAttack>(emptyAttack())
const attackFormOpen = ref(false)
const attackAbilityOptions = computed(() => [
  ...ABILITIES.map((a) => ({ value: a, label: abilityName(a) })),
  ...(spellAbility(s.value) ? [{ value: 'spell', label: st('attackSpell') }] : []),
])
function openAttack(a?: Srd5eAttack) {
  Object.assign(attackDraft, a ? { ...a } : emptyAttack())
  attackFormOpen.value = true
}
async function saveAttack() {
  if (!attackDraft.name.trim() || !parseDamage(attackDraft.damage)) return
  const item = { ...attackDraft, name: attackDraft.name.trim(), id: attackDraft.id || crypto.randomUUID() }
  const list = attackDraft.id ? s.value.attacks.map((a) => (a.id === attackDraft.id ? item : a)) : [...s.value.attacks, item]
  attackFormOpen.value = false
  await patch({ attacks: list })
}
const removeAttack = (id: string) => patch({ attacks: s.value.attacks.filter((a) => a.id !== id) })

function attackAbility(a: Srd5eAttack): Ability {
  return a.ability === 'spell' ? (spellAbility(s.value) ?? 'int') : a.ability
}
const attackBonus = (a: Srd5eAttack) => abilityMod(s.value, attackAbility(a)) + (a.proficient ? s.value.proficiencyBonus : 0) + a.bonus
const damageMod = (a: Srd5eAttack) => (a.addModifier ? abilityMod(s.value, attackAbility(a)) : 0)
const attackIcon = (a: Srd5eAttack) => (a.ability === 'spell' ? 'mdi-auto-fix' : a.ability === 'dex' ? 'mdi-bow-arrow' : 'mdi-sword')

/** Attacks whose last roll was a Critical Hit: their next damage doubles the dice. */
const critReady = reactive<Record<string, boolean>>({})
/** Custom attacks with Strength or Dexterity: Disadvantage in an armor without training. */
const attackDis = (a: Srd5eAttack): DisReason[] => (armorUntrained(s.value) && ['str', 'dex'].includes(attackAbility(a)) ? ['armor'] : [])
async function rollAttack(e: MouseEvent, a: Srd5eAttack) {
  const t = props.target
  const label = t ? st('roll.attackOn', { name: a.name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name: a.name })
  const msg = await rollD20(e, attackBonus(a), label, attackDis(a))
  if (msg) critReady[a.id] = keptD20(msg) === 20
}
async function rollDamage(a: Srd5eAttack) {
  const crit = !!critReady[a.id]
  const formula = damageFormula(a.damage, damageMod(a), crit)
  if (!formula) return
  const type = a.damageType ? ` (${a.damageType})` : ''
  await send(formula, `${st(crit ? 'roll.critDamage' : 'roll.damage', { name: a.name })}${type}`)
  critReady[a.id] = false
}

// ── Spellcasting ──────────────────────────────────────────────────────

const slots = computed(() => spellSlots(s.value))
const pact = computed(() => pactSlots(s.value))
function toggleSlot(levelIndex: number, pip: number) {
  const used = [...s.value.spellSlotsUsed]
  // Clicking a used pip frees it, a free one spends it (pips fill from the left).
  used[levelIndex] = pip < (used[levelIndex] ?? 0) ? pip : pip + 1
  void patch({ spellSlotsUsed: used })
}
const togglePact = (pip: number) => patch({ pactSlotsUsed: pip < s.value.pactSlotsUsed ? pip : pip + 1 })

// ── Features ──────────────────────────────────────────────────────────

const emptyFeature = (): Srd5eFeature => ({ id: '', name: '', text: '', usesMax: 0, used: 0, recharge: null })
const featureDraft = reactive<Srd5eFeature>(emptyFeature())
const featureFormOpen = ref(false)
const openFeatures = ref<Record<string, boolean>>({})
const rechargeOptions = computed(() => [
  { value: null, label: st('recharge.none') }, { value: 'short', label: st('recharge.short') }, { value: 'long', label: st('recharge.long') },
])
function openFeature(f?: Srd5eFeature) {
  Object.assign(featureDraft, f ? { ...f } : emptyFeature())
  featureFormOpen.value = true
}
async function saveFeature() {
  if (!featureDraft.name.trim()) return
  const item = { ...featureDraft, name: featureDraft.name.trim(), id: featureDraft.id || crypto.randomUUID(), used: Math.min(featureDraft.used, featureDraft.usesMax) }
  const list = featureDraft.id ? s.value.features.map((f) => (f.id === featureDraft.id ? item : f)) : [...s.value.features, item]
  featureFormOpen.value = false
  await patch({ features: list })
}
const removeFeature = (id: string) => patch({ features: s.value.features.filter((f) => f.id !== id) })
const toggleUse = (f: Srd5eFeature, pip: number) =>
  patch({ features: s.value.features.map((x) => (x.id === f.id ? { ...x, used: pip < x.used ? pip : pip + 1 } : x)) })

// ── Texts (saved when leaving the field) ──────────────────────────────

const drafts = reactive({ languages: '', training: '', notes: '' })
watch(sheet, (v) => { drafts.languages = v.languages; drafts.training = v.training; drafts.notes = v.notes }, { immediate: true })
function commitText(key: 'languages' | 'training' | 'notes') {
  if (drafts[key] !== s.value[key]) void patch({ [key]: drafts[key] })
}
const COINS = ['cp', 'sp', 'ep', 'gp', 'pp'] as const
</script>

<template>
  <!-- ═══ Compact: HP and AC (token bar, lists) ═══ -->
  <div v-if="compact" class="dnd-sheet compact">
    <div class="dnd-compact">
      <q-icon name="mdi-heart" color="red-4" size="14px" />
      <q-linear-progress :value="hpPercent / 100" color="red-6" track-color="grey-9" rounded size="10px" class="col" />
      <span class="dnd-compact-val">{{ s.pvCurrent }}/{{ s.pvMax }}<template v-if="s.hpTemp"> +{{ s.hpTemp }}</template></span>
      <span class="dnd-compact-ac"><q-icon name="mdi-shield-half-full" size="13px" />{{ s.ac }}</span>
    </div>
  </div>

  <!-- ═══ An SRD creature: its stat block ═══ -->
  <div v-else-if="s.monster" class="dnd-sheet p5 p5-creature">
    <Srd5eStatBlock :creature="s.monster" :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" :roll-d20="rollD20" />
  </div>

  <!-- ═══ The parchment sheet ═══ -->
  <div v-else class="dnd-sheet p5" :class="{ down: s.pvCurrent === 0, still: reduced, [`mode-${rollMode}`]: true }">
    <svg v-for="c in ['tl', 'tr', 'bl', 'br']" :key="c" class="p5-corner" :class="c" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
      <path d="M2 20 V6 Q2 2 6 2 H20" /><path d="M6 14 Q6 6 14 6" /><circle cx="6" cy="6" r="1.6" fill="currentColor" />
    </svg>

    <!-- 1. Banner: crest of the class, level, species, background, XP -->
    <header class="p5-banner">
      <div class="p5-crest" :title="st(`classes.${s.classKey}`)">
        <svg viewBox="0 0 58 66" aria-hidden="true">
          <path d="M29 2 L54 10 V30 C54 48 42 58 29 64 C16 58 4 48 4 30 V10 Z" class="p5-crest-fill" stroke-width="2.5" />
          <path d="M29 8 L48 14 V30 C48 44 39 52 29 57 C19 52 10 44 10 30 V14 Z" fill="none" class="p5-crest-inner" stroke-width=".8" />
        </svg>
        <q-icon :name="CLASS_ICONS[s.classKey]" class="p5-crest-icon" />
        <span class="p5-crest-lv">{{ st('levelShort', { n: s.level }) }}</span>
      </div>
      <div class="p5-ident">
        <h2 class="p5-title">{{ st(`classes.${s.classKey}`) }}</h2>
        <div class="p5-line">
          <b>{{ st(`species.${s.speciesKey}`) }}</b> · {{ st(`backgrounds.${s.backgroundKey}`) }}
          <button v-if="canEdit" type="button" class="p5-edit" :aria-label="st('identityTitle')" @click="identityOpen = true"><q-icon name="mdi-pencil" />{{ st('editIdentity') }}</button>
        </div>
        <div v-if="canEdit" class="p5-grow">
          <button v-if="s.level < 20" type="button" class="p5-edit p5-levelup" @click="levelUpOpen = true"><q-icon name="mdi-arrow-up-bold-circle" />{{ st('ft.levelUp') }}</button>
          <button type="button" class="p5-edit p5-guided" @click="wizardOpen = true"><q-icon name="mdi-feather" />{{ st('ft.createGuided') }}</button>
        </div>
        <div class="p5-xp">
          <span class="p5-num">{{ numberFormat.format(s.xp) }} {{ st('xp') }}</span>
          <div class="p5-xp-track" role="progressbar" :aria-valuenow="Math.round(xpPercent)" aria-valuemin="0" aria-valuemax="100" :aria-label="st('xp')"><i :style="{ width: `${xpPercent}%` }" /></div>
          <span class="p5-lbl">{{ nextXp == null ? st('xpMax') : st('xpNext', { n: numberFormat.format(nextXp) }) }}</span>
        </div>
      </div>
      <button type="button" class="p5-insp" :class="{ on: s.inspiration }" :aria-pressed="s.inspiration" :aria-label="st('inspiration')" :disabled="!canEdit" @click="patch({ inspiration: !s.inspiration })">
        <q-icon name="mdi-star-four-points" />
        <small>{{ st('inspirationShort') }}</small>
        <q-tooltip>{{ st('inspiration') }} — {{ st('inspirationTip') }}</q-tooltip>
      </button>
    </header>

    <!-- 2. Roll mode, always at hand -->
    <div v-if="canRoll" class="p5-mode">
      <div class="p5-mode-seg" role="radiogroup" :aria-label="st('modeLabel')">
        <button v-for="m in (['dis', 'normal', 'adv'] as const)" :key="m" type="button" role="radio" :class="[m, { on: rollMode === m }]"
          :aria-checked="rollMode === m" :aria-label="st(`mode.${m}`)" :title="st(`mode.${m}`)" @click="rollMode = m">
          <template v-if="m === 'dis'">▼<span class="p5-lbl">&nbsp;{{ st('mode.dis') }}</span></template>
          <template v-else-if="m === 'adv'">▲<span class="p5-lbl">&nbsp;{{ st('mode.adv') }}</span></template>
          <template v-else><span class="p5-lbl">{{ st('mode.normal') }}</span><span class="p5-ico-n">d20</span></template>
        </button>
      </div>
      <span class="p5-mode-hint"><kbd>{{ st('keyShift') }}</kbd> + clic = {{ st('mode.adv') }} · <kbd>Ctrl</kbd> + clic = {{ st('mode.dis') }}</span>
    </div>

    <!-- 3. Vitals: AC, HP, initiative -->
    <section class="p5-vitals">
      <component :is="canEdit ? 'button' : 'div'" :type="canEdit ? 'button' : undefined" class="p5-shield dnd-ac" :aria-label="`${st('acLong')} ${s.ac}`">
        <svg viewBox="0 0 92 104" aria-hidden="true">
          <path d="M46 3 L88 15 V48 C88 76 68 92 46 101 C24 92 4 76 4 48 V15 Z" class="p5-seal-shape" stroke-width="3" />
          <path d="M46 11 L80 21 V48 C80 70 64 84 46 92 C28 84 12 70 12 48 V21 Z" fill="none" class="p5-seal-inner" stroke-width="1.5" />
        </svg>
        <span class="p5-in"><span class="p5-big p5-num dnd-ac-val">{{ s.ac }}</span><span class="p5-cap p5-cap-long">{{ st('acLong') }}</span><span class="p5-cap p5-cap-short">{{ st('ac') }}</span></span>
        <q-tooltip>{{ st('acLong') }} — {{ acFormula }}<template v-if="s.shield"> + 2</template></q-tooltip>
        <q-menu v-if="canEdit" class="sg-pop dnd-pop" anchor="bottom left" self="top left">
          <div class="dnd-pop-body">
            <q-btn-toggle :model-value="s.acMode" no-caps dense unelevated toggle-color="primary" :options="[{ value: 'unarmored', label: st('acComputed') }, { value: 'manual', label: st('acManual') }]" @update:model-value="patch({ acMode: $event })" />
            <q-input v-if="s.acMode === 'manual'" :model-value="s.acManual" type="number" dense outlined dark :label="st('acValue')" @change="patch({ acManual: Number($event) })" />
            <q-select :model-value="s.armorKey" :options="armorOptions" emit-value map-options dense outlined dark :label="st('armorLabel')" @update:model-value="setArmor($event)">
              <template #option="scope">
                <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label v-if="scope.opt.caption" caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
              </template>
            </q-select>
            <q-toggle :model-value="s.shield" :label="st('shield')" @update:model-value="patch({ shield: $event })" />
            <small v-for="w in armorWarnings" :key="w" class="dnd-hint">{{ w }}</small>
            <q-input :model-value="s.acBonus" type="number" dense outlined dark :label="st('acBonus')" @change="patch({ acBonus: Number($event) })" />
          </div>
        </q-menu>
      </component>

      <div class="p5-hp" role="group" :aria-label="st('hp')">
        <div class="p5-hp-top">
          <span class="p5-cap p5-hp-cap" :title="st('hp')"><q-icon name="mdi-heart" class="p5-heart" /><span class="p5-lbl p5-hp-long">{{ st('hp') }}</span><span class="p5-lbl p5-hp-short">{{ st('hpShort') }}</span></span>
          <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-temp" :class="{ empty: !s.hpTemp }" :aria-label="`${st('hpTemp')} ${s.hpTemp}`">
            <q-icon name="mdi-shield" />+{{ s.hpTemp }}<span class="p5-lbl">&nbsp;{{ st('hpTempShort') }}</span>
            <q-tooltip>{{ st('hpTempTip') }}</q-tooltip>
            <q-popup-edit v-if="canEdit" :model-value="s.hpTemp" v-slot="scope" @save="(v: unknown) => patch({ hpTemp: Math.max(0, Math.round(Number(v) || 0)) })">
              <q-input v-model.number="scope.value" type="number" min="0" dense autofocus outlined dark :label="st('hpTemp')" @keyup.enter="scope.set" />
            </q-popup-edit>
          </component>
          <span class="p5-hp-val p5-num">
            {{ s.pvCurrent }}<small> / <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-hp-max" :aria-label="st('hpMax')">{{ s.pvMax }}
              <q-menu v-if="canEdit" class="sg-pop dnd-pop">
                <div class="dnd-pop-body">
                  <small class="dnd-hint">{{ st('hpFormula', { die: cls.hitDie, gain: fixedGain }) }}<template v-if="s.speciesKey === 'dwarf'"> · {{ st('hpDwarf', { n: s.level }) }}</template></small>
                  <q-btn-toggle :model-value="s.hpMethod" no-caps dense unelevated toggle-color="primary" :options="[{ value: 'fixed', label: st('hpFixed', { n: fixedGain }) }, { value: 'rolled', label: st('hpRolled') }]" @update:model-value="patch({ hpMethod: $event })" />
                  <div v-if="s.hpMethod === 'rolled' && s.level > 1" class="dnd-rolls">
                    <q-input v-for="l in s.level - 1" :key="l" :model-value="s.hpRolls[l - 1] ?? fixedGain" type="number" min="1" :max="cls.hitDie" dense outlined dark :label="st('hpRollLevel', { n: l + 1 })" @change="setHpRoll(l - 1, Number($event))" />
                  </div>
                  <q-input :model-value="s.hpMaxBonus" type="number" dense outlined dark :label="st('hpMaxBonus')" @change="patch({ hpMaxBonus: Number($event) })" />
                </div>
              </q-menu>
            </component></small>
          </span>
        </div>
        <div class="p5-hp-bar" aria-hidden="true">
          <i :style="{ width: `${hpPercent}%` }" />
          <em v-if="s.hpTemp" :style="{ width: `${tempPercent}%` }" />
        </div>
        <div v-if="canEdit && s.pvCurrent > 0" class="p5-hp-act">
          <input v-model.number="hpAmount" type="number" min="0" placeholder="0" :aria-label="st('hpAmount')" @keyup.enter="applyDamage">
          <button type="button" class="p5-btn dmg" :aria-label="st('damage')" :title="st('damage')" :disabled="!hpAmount" @click="applyDamage"><q-icon name="mdi-sword" /><span class="p5-lbl">{{ st('damage') }}</span></button>
          <button type="button" class="p5-btn heal" :aria-label="st('heal')" :title="st('heal')" :disabled="!hpAmount" @click="applyHeal"><q-icon name="mdi-heart" /><span class="p5-lbl">{{ st('heal') }}</span></button>
        </div>

        <!-- Death Saving Throws, at 0 HP -->
        <div v-if="s.pvCurrent === 0" class="p5-death" role="group" :aria-label="st('deathSaves')">
          <q-icon name="mdi-skull" class="p5-skull" />
          <div class="p5-death-col" :title="st('deathSuccesses')">
            <span class="p5-lbl">{{ st('deathSuccesses') }}</span><q-icon name="mdi-check-bold" class="p5-ico-n ok" />
            <span class="p5-pips ok" :aria-label="`${st('deathSuccesses')} ${s.deathSuccesses}/3`"><i v-for="n in 3" :key="n" :class="{ on: n <= s.deathSuccesses }" /></span>
          </div>
          <div class="p5-death-col" :title="st('deathFailures')">
            <span class="p5-lbl">{{ st('deathFailures') }}</span><q-icon name="mdi-close-thick" class="p5-ico-n ko" />
            <span class="p5-pips ko" :aria-label="`${st('deathFailures')} ${s.deathFailures}/3`"><i v-for="n in 3" :key="n" :class="{ on: n <= s.deathFailures }" /></span>
          </div>
          <b v-if="isDead" class="p5-dead">{{ st('dead') }}</b>
          <b v-else-if="isStable" class="p5-stable">{{ st('stable') }}</b>
          <button v-else-if="canEdit && canRoll" type="button" class="p5-btn p5-death-roll" :title="st('deathSaves')" @click="rollDeathSave">
            <q-icon name="mdi-dice-d20" />{{ st('deathRoll') }}
          </button>
          <div v-if="canEdit" class="p5-death-heal">
            <input v-model.number="hpAmount" type="number" min="0" placeholder="0" :aria-label="st('hpAmount')" @keyup.enter="applyHeal">
            <button type="button" class="p5-btn heal" :aria-label="st('heal')" :title="st('heal')" :disabled="!hpAmount" @click="applyHeal"><q-icon name="mdi-heart" /></button>
          </div>
        </div>
      </div>

      <button type="button" class="p5-init" :disabled="!canRoll" :aria-label="`${st('initiative')} ${signed(s.initiative)}`" @click="rollInitiative">
        <svg viewBox="0 0 84 84" aria-hidden="true"><path d="M42 3 L79 24 V60 L42 81 L5 60 V24 Z" class="p5-seal-shape" stroke-width="2.5" /></svg>
        <span class="p5-in"><span class="p5-big p5-num"><Signed :v="s.initiative" /></span><span class="p5-cap">{{ st('initiative') }}</span></span>
        <span v-if="testDisadvantage(s, 'dex').length" class="p5-dis p5-dis--corner" :title="disTitle(testDisadvantage(s, 'dex'))">▼</span>
        <span v-else-if="initiativeAdvantage(s).length" class="p5-adv p5-dis--corner" :title="advTitle(initiativeAdvantage(s))">▲</span>
      </button>
    </section>

    <div class="p5-seals">
      <span class="p5-seal" :title="st('proficiency')"><q-icon name="mdi-star-circle" /><span class="p5-lbl">{{ st('proficiencyShort') }}</span><b class="p5-num"><Signed :v="s.proficiencyBonus" /></b></span>
      <span class="p5-seal" :title="st('speed')"><q-icon name="mdi-run-fast" /><span class="p5-lbl">{{ st('speed') }}</span><b class="p5-num">{{ speed }}</b></span>
      <span class="p5-seal" :title="st('passive')"><q-icon name="mdi-eye-outline" /><span class="p5-lbl">{{ st('passive') }}</span><b class="p5-num">{{ passivePerception(s) }}</b></span>
      <span class="p5-seal tag" :title="st('size', { size: sizeText })"><q-icon name="mdi-human-male-height" /><span class="p5-lbl">{{ st('sizeLabel') }}</span>{{ sizeText }}</span>
      <span v-if="darkvision" class="p5-seal tag" :title="st('darkvision', { n: locale === 'fr' ? numberFormat.format(feetToMeters(darkvision)) : darkvision })">
        <q-icon name="mdi-moon-waning-crescent" /><span class="p5-lbl">{{ st('darkvisionLabel') }}</span>{{ distance(darkvision) }}
      </span>
      <button v-if="s.concentration" type="button" class="p5-seal p5-conc" :class="{ check: s.concentrationDc > 0 }"
        :title="s.concentrationDc > 0 ? st('sp.concCheck', { dc: s.concentrationDc }) : st('sp.concentration')" @click="tab = 'spells'">
        <q-icon name="mdi-head-snowflake-outline" /><span class="p5-lbl">{{ st('sp.concentration') }}</span><b v-if="s.concentrationDc > 0">{{ st('sp.dcShort', { dc: s.concentrationDc }) }}</b>
      </button>
    </div>

    <!-- 4. Endurance: Hit Point Dice, Exhaustion, rests -->
    <section class="p5-endure">
      <div class="p5-endure-rows">
        <div class="p5-endure-row" :title="st('hitDice')">
          <span class="p5-lab p5-lbl">{{ st('hitDice') }}</span>
          <span class="p5-dice" aria-hidden="true"><i v-for="n in s.level" :key="n" :class="{ used: n > hitDiceLeft(s) }" /></span>
          <span>{{ st('hitDiceLeft', { left: hitDiceLeft(s), total: s.level, die: cls.hitDie }) }}</span>
          <button v-if="canEdit" type="button" class="p5-btn ghost small" :aria-label="st('spendHitDie')" :title="st('spendHitDie')" :disabled="!canRoll || hitDiceLeft(s) <= 0 || s.pvCurrent <= 0" @click="spendHitDie">
            <q-icon name="mdi-dice-multiple" /><span class="p5-lbl">{{ st('spend') }}</span>
          </button>
        </div>
        <div class="p5-endure-row" :title="st('exhaustion')">
          <span class="p5-lab"><q-icon name="mdi-sleep" /><span class="p5-lbl">{{ st('exhaustion') }}</span></span>
          <span class="p5-exh" role="group" :aria-label="`${st('exhaustion')} ${s.exhaustion}/6`">
            <button v-for="n in 6" :key="n" type="button" :class="{ on: n <= s.exhaustion }" :disabled="!canEdit" :aria-label="`${st('exhaustion')} ${n}`" @click="setExhaustion(n)" />
          </span>
          <span v-if="s.exhaustion >= 6" class="p5-dead">{{ st('dead') }}</span>
          <template v-else-if="s.exhaustion">
            <span class="p5-lbl">{{ st('exhaustionEffect', { d20: 2 * s.exhaustion, speed: exhaustionSpeed }) }}</span>
            <span class="p5-ico-n">{{ st('exhaustionShort', { d20: 2 * s.exhaustion, speed: exhaustionSpeed }) }}</span>
          </template>
          <span v-else class="p5-faint">{{ st('exhaustionNone') }}</span>
        </div>
      </div>
      <div v-if="canEdit" class="p5-rests">
        <button type="button" class="p5-btn small" :aria-label="st('shortRest')" :disabled="s.pvCurrent <= 0" @click="shortRest">
          <q-icon name="mdi-campfire" /><span class="p5-lbl">{{ st('shortRest') }}</span><q-tooltip>{{ st('shortRest') }} — {{ st('shortRestTip') }}</q-tooltip>
        </button>
        <button type="button" class="p5-btn small" :aria-label="st('longRest')" :disabled="s.pvCurrent <= 0" @click="longRest">
          <q-icon name="mdi-weather-night" /><span class="p5-lbl">{{ st('longRest') }}</span><q-tooltip>{{ st('longRest') }} — {{ st('longRestTip') }}</q-tooltip>
        </button>
      </div>
    </section>

    <!-- 5. Tabs: icons, the name of the open one -->
    <div class="p5-tabs" role="tablist">
      <button v-for="tb in TABS" :key="tb.key" type="button" role="tab" :class="{ on: tab === tb.key }" :aria-selected="tab === tb.key"
        :aria-label="st(`tabs.${tb.key}`)" :title="st(`tabs.${tb.key}`)" @click="tab = tb.key">
        <q-icon :name="tb.icon" /><span class="p5-tab-lbl">{{ st(`tabs.${tb.key}`) }}</span>
      </button>
    </div>

    <!-- Abilities: six identical medallions, then the 18 skills in two even columns -->
    <div v-show="tab === 'main'" class="p5-panel" role="tabpanel">
      <div class="p5-abilities">
        <div v-for="a in ABILITIES" :key="a" class="p5-ab" :class="{ hl: hoverAbility === a }" @mouseenter="hoverAbility = a" @mouseleave="hoverAbility = null">
          <div class="p5-medal">
            <button type="button" class="p5-medal-btn" :disabled="!canRoll" :aria-label="st('roll.check', { ability: abilityName(a) })" @click="rollCheck($event, a)">
              <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" class="p5-seal-shape" stroke-width="2.5" /><circle cx="26" cy="26" r="19.5" fill="none" class="p5-seal-inner" /></svg>
              <span class="p5-mod p5-num"><Signed :v="abilityMod(s, a)" /></span>
            </button>
            <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-score" :aria-label="`${abilityName(a)} — ${st('score')} ${s.abilities[a]}`">
              {{ s.abilities[a] }}
              <q-popup-edit v-if="canEdit" :model-value="s.baseAbilities[a]" v-slot="scope" @save="(v: unknown) => setScore(a, Number(v))">
                <q-input v-model.number="scope.value" type="number" min="1" max="30" dense autofocus outlined dark :label="`${abilityName(a)} — ${st('score')}`" @keyup.enter="scope.set" />
              </q-popup-edit>
            </component>
            <span v-if="testDisadvantage(s, a).length" class="p5-dis p5-dis--corner" :title="disTitle(testDisadvantage(s, a))">▼</span>
          </div>
          <div class="p5-ab-name">{{ abilityName(a) }}<small>{{ st(`abbr.${a}`) }}</small></div>
          <div class="p5-row save" :class="{ prof: saveProficient(s, a) }">
            <button type="button" class="p5-mark" :disabled="!canEdit || classSave(a)" :aria-pressed="saveProficient(s, a)"
              :aria-label="`${st('save')} ${abilityName(a)} : ${saveProficient(s, a) ? st('profOn') : st('profNone')}`" @click="toggleExtraSave(a)">
              <q-tooltip v-if="classSave(a)">{{ st('saveClass') }}</q-tooltip>
            </button>
            <button type="button" class="p5-row-roll" :disabled="!canRoll" :aria-label="st('roll.save', { ability: abilityName(a) })" @click="rollSave($event, a)">
              <span class="p5-name">{{ st('saveShort') }}</span><span v-if="testDisadvantage(s, a).length" class="p5-dis" :title="disTitle(testDisadvantage(s, a))">▼</span><span v-if="saveAdvantage(s, a).length" class="p5-adv" :title="advTitle(saveAdvantage(s, a))">▲</span><span class="p5-bonus p5-num"><Signed :v="saveBonus(s, a)" /></span>
            </button>
          </div>
        </div>
      </div>

      <div class="p5-rule"><span>{{ st('skillsTitle') }}</span></div>
      <ul class="p5-skills">
        <li v-for="(k, i) in orderedSkills" :key="k" class="p5-row dnd-skill" :class="{ prof: skillLevel(s, k) >= 1, exp: skillLevel(s, k) === 2, first: i === 0 || SKILLS[orderedSkills[i - 1]!] !== SKILLS[k], hl: hoverAbility === SKILLS[k] }"
          @mouseenter="hoverAbility = SKILLS[k]" @mouseleave="hoverAbility = null">
          <button type="button" class="p5-mark" :disabled="!canEdit" :aria-label="`${st(`skills.${k}`)} : ${profLabel(skillLevel(s, k), k)}`" @click="cycleSkill(k)">
            <q-tooltip>{{ profLabel(skillLevel(s, k), k) }}</q-tooltip>
          </button>
          <button type="button" class="p5-row-roll" :disabled="!canRoll" @click="rollSkill($event, k)">
            <span class="p5-name">{{ st(`skills.${k}`) }}</span>
            <span v-if="testDisadvantage(s, SKILLS[k], k).length" class="p5-dis" :title="disTitle(testDisadvantage(s, SKILLS[k], k))">▼</span>
            <span v-if="checkAdvantage(s, SKILLS[k], k).length" class="p5-adv" :title="advTitle(checkAdvantage(s, SKILLS[k], k))">▲</span>
            <span v-if="isBackgroundSkill(s, k)" class="p5-src" :title="st('profBackground')">{{ st('bgShort') }}</span>
            <span class="p5-abbr">{{ st(`abbr.${SKILLS[k]}`) }}</span>
            <span class="p5-bonus p5-num"><Signed :v="skillBonus(s, k)" /></span>
          </button>
        </li>
      </ul>
      <div class="p5-legend">
        <span><i class="p5-mark" />{{ st('profNone') }}</span>
        <span class="prof"><i class="p5-mark" /><span>{{ st('profOn') }} (<Signed :v="s.proficiencyBonus" />)</span></span>
        <span class="exp"><i class="p5-mark" /><span>{{ st('profExpertise') }} (<Signed :v="2 * s.proficiencyBonus" />)</span></span>
        <span v-if="canEdit" class="p5-lbl">{{ st('legendHint') }}</span>
      </div>
    </div>

    <!-- Combat: equipment (armor, Shield), weapons of the SRD, other attacks -->
    <div v-show="tab === 'combat'" class="p5-panel" role="tabpanel">
      <div class="p5-rule"><span>{{ st('equipment') }}</span></div>
      <div class="p5-equip">
        <template v-if="canEdit">
          <div class="p5-equip-armor">
            <q-select :model-value="s.armorKey" :options="armorOptions" emit-value map-options dense outlined :label="st('armorLabel')" @update:model-value="setArmor($event)">
            <template #option="scope">
              <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label v-if="scope.opt.caption" caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
            </template>
          </q-select>
          </div>
          <q-toggle :model-value="s.shield" :label="st('shieldWith')" class="p5-equip-shield" @update:model-value="patch({ shield: $event })" />
        </template>
        <p v-else class="p5-equip-ro">
          {{ s.armorKey ? st(`armors.${s.armorKey}`) : st('noArmor') }}<template v-if="s.shield"> · {{ st('shieldName') }}</template>
        </p>
        <p class="p5-equip-ac"><q-icon name="mdi-shield-half-full" /> {{ st('ac') }} <b class="p5-num">{{ s.ac }}</b> — {{ acFormula }}</p>
        <ul v-if="armorWarnings.length" class="p5-warn">
          <li v-for="w in armorWarnings" :key="w"><q-icon name="mdi-alert-outline" />{{ w }}</li>
        </ul>
      </div>

      <div class="p5-rule"><span>{{ st('weaponsTitle') }}</span></div>
      <p v-if="masteryMax" class="p5-mastery-count" :title="st('masteryRest')">
        <q-icon name="mdi-star-four-points" />{{ st('masteryCount', { n: s.masteries.length, max: masteryMax }) }}
      </p>
      <p v-if="!s.weapons.length" class="p5-faint">{{ st('noWeapons') }}</p>
      <div v-for="w in s.weapons" :key="w.id" class="p5-atk p5-weapon dnd-weapon">
        <span class="p5-atk-ico"><q-icon :name="WEAPONS[w.key].ranged ? 'mdi-bow-arrow' : 'mdi-sword'" /></span>
        <div class="p5-weapon-main">
          <span class="p5-atk-name">{{ weaponLabel(w) }}<b v-if="w.qty > 1" class="p5-qty">× {{ w.qty }}</b><small>{{ weaponMeta(w.key) }}</small></span>
          <div class="p5-props">
            <span v-for="pr in weaponProps(w.key)" :key="pr.key" class="p5-prop" tabindex="0">
              {{ pr.label }}<q-tooltip max-width="320px">{{ st(`propsInfo.${pr.key}`) }}<template v-if="pr.key === 'ammunition' || pr.key === 'thrown'"> {{ st('range') }}</template></q-tooltip>
            </span>
            <span v-if="!weaponProficient(s, w.key)" class="p5-prop p5-prop--warn" tabindex="0">{{ st('profNone') }}<q-tooltip>{{ st('notProficient') }}</q-tooltip></span>
            <component :is="canEdit && masteryMax ? 'button' : 'span'" v-if="masteryMax || masteryActive(s, w.key)" :type="canEdit && masteryMax ? 'button' : undefined"
              class="p5-mastery" :class="{ on: masteryActive(s, w.key), off: !masteryAllowed(s, w.key) }"
              :disabled="canEdit && masteryMax ? (!masteryAllowed(s, w.key) || (!s.masteries.includes(w.key) && s.masteries.length >= masteryMax)) : undefined"
              :aria-pressed="canEdit && masteryMax ? masteryActive(s, w.key) : undefined" @click="canEdit && masteryMax ? toggleMastery(w.key) : undefined">
              <q-icon :name="masteryActive(s, w.key) ? 'mdi-star-four-points' : 'mdi-star-four-points-outline'" />{{ st(`masteries.${WEAPONS[w.key].mastery}`) }}
              <template v-if="masteryActive(s, w.key) && masteryValue(w)"> · {{ masteryValue(w) }}</template>
              <q-tooltip max-width="340px">{{ masteryActive(s, w.key) ? st('masteryOn') : st('masteryOff') }} — {{ masteryTip(w) }}</q-tooltip>
            </component>
          </div>
        </div>
        <div class="p5-weapon-rolls">
          <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(weaponAttack(s, w.key, w.magic)) })" @click="rollWeaponAttack($event, w)">
            <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="weaponAttack(s, w.key, w.magic)" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
            <span v-if="weaponDisadvantage(s, w.key).length" class="p5-dis p5-dis--corner" :title="disTitle(weaponDisadvantage(s, w.key))">▼</span>
          </button>
          <button type="button" class="p5-roll" :class="{ crit: critReady[w.id] }" :disabled="!canRoll" :aria-label="st('damageRoll', { formula: weaponDamageText(w, 'one') })" @click="rollWeaponDamage(w, 'one')">
            <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ weaponDamageText(w, 'one') }}</b>
            <span class="p5-roll-cap">{{ critReady[w.id] ? st('critShort') : st('damage') }}</span>
            <q-tooltip v-if="critReady[w.id]">{{ st('critReady') }}</q-tooltip>
          </button>
          <button v-if="WEAPONS[w.key].versatile" type="button" class="p5-roll" :class="{ crit: critReady[w.id] }" :disabled="!canRoll" :aria-label="`${st('twoHands')} ${weaponDamageText(w, 'two')}`" @click="rollWeaponDamage(w, 'two')">
            <b class="p5-num">{{ weaponDamageText(w, 'two') }}</b><span class="p5-roll-cap">{{ st('twoHands') }}</span>
          </button>
          <button v-if="weaponHas(w.key, 'light')" type="button" class="p5-roll" :disabled="!canRoll" :aria-label="`${st('offhand')} ${weaponDamageText(w, 'offhand')}`" @click="rollWeaponDamage(w, 'offhand')">
            <b class="p5-num">{{ weaponDamageText(w, 'offhand') }}</b><span class="p5-roll-cap">{{ st('offhand') }}</span>
            <q-tooltip max-width="300px">{{ st('offhandTip') }}</q-tooltip>
          </button>
          <button v-if="sneakWeapon(s, w.key)" type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('ft.sneak', { n: sneakDice(s.level) })" @click="rollSneak(w)">
            <b class="p5-num">{{ sneakDice(s.level) * (critReady[w.id] ? 2 : 1) }}d6</b><span class="p5-roll-cap">{{ nameOf('rogue.sneakAttack') }}</span>
          </button>
        </div>
        <span v-if="canEdit" class="p5-atk-edit">
          <q-btn flat round dense size="xs" icon="mdi-auto-fix" :aria-label="`${st('magicBonus')} — ${weaponLabel(w)}`">
            <q-menu class="sg-pop dnd-pop">
              <q-list dense>
                <q-item v-for="n in 4" :key="n" v-close-popup clickable :active="w.magic === n - 1" @click="setMagic(w.id, n - 1)">
                  <q-item-section>{{ n === 1 ? st('magicNone') : `+${n - 1}` }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
            <q-tooltip>{{ st('magicBonus') }}</q-tooltip>
          </q-btn>
          <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: weaponLabel(w) })" @click="removeWeapon(w.id)" />
        </span>
      </div>
      <div class="p5-atk p5-weapon dnd-unarmed">
        <span class="p5-atk-ico"><q-icon name="mdi-hand-back-right" /></span>
        <div class="p5-weapon-main"><span class="p5-atk-name">{{ st('rollX.unarmed') }}<small>{{ st('damageTypes.bludgeoning') }}</small></span></div>
        <div class="p5-weapon-rolls">
          <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(unarmed.attack) })" @click="rollUnarmed($event)">
            <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="unarmed.attack" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
          </button>
          <button type="button" class="p5-roll" :class="{ crit: critReady.unarmed }" :disabled="!canRoll" :aria-label="st('damageRoll', { formula: unarmedDamageText })" @click="rollUnarmedDamage">
            <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ unarmedDamageText }}</b><span class="p5-roll-cap">{{ critReady.unarmed ? st('critShort') : st('damage') }}</span>
          </button>
        </div>
      </div>
      <q-select v-if="canEdit" :model-value="null" :options="weaponOptions" emit-value map-options dense outlined use-input hide-selected fill-input input-debounce="0"
        :label="st('addWeapon')" class="p5-add-weapon" @filter="filterWeapons" @update:model-value="addWeapon($event)">
        <template #prepend><q-icon name="add" /></template>
        <template #option="scope">
          <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
        </template>
      </q-select>

      <div class="p5-rule"><span>{{ st('otherAttacks') }}</span></div>
      <p v-if="!s.attacks.length" class="p5-faint">{{ st('noAttacks') }}</p>
      <div v-for="a in s.attacks" :key="a.id" class="p5-atk dnd-attack">
        <span class="p5-atk-ico"><q-icon :name="attackIcon(a)" /></span>
        <span class="p5-atk-name">{{ a.name }}<small v-if="a.damageType">{{ a.damageType }}</small></span>
        <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(attackBonus(a)) })" @click="rollAttack($event, a)">
          <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="attackBonus(a)" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
        </button>
        <button type="button" class="p5-roll" :class="{ crit: critReady[a.id] }" :disabled="!canRoll || !damageFormula(a.damage, damageMod(a), false)"
          :aria-label="st('damageRoll', { formula: damageFormula(a.damage, damageMod(a), !!critReady[a.id]) ?? a.damage })" @click="rollDamage(a)">
          <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ damageFormula(a.damage, damageMod(a), !!critReady[a.id]) ?? a.damage }}</b>
          <span class="p5-roll-cap">{{ critReady[a.id] ? st('critShort') : st('damage') }}</span>
          <q-tooltip v-if="critReady[a.id]">{{ st('critReady') }}</q-tooltip>
        </button>
        <span v-if="canEdit" class="p5-atk-edit">
          <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: a.name })" @click="openAttack(a)" />
          <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: a.name })" @click="removeAttack(a.id)" />
        </span>
      </div>
      <button v-if="canEdit && !attackFormOpen" type="button" class="p5-add" @click="openAttack()"><q-icon name="add" />{{ st('addAttack') }}</button>
      <q-form v-if="attackFormOpen" class="p5-form" @submit.prevent="saveAttack">
        <q-input v-model="attackDraft.name" dense outlined autofocus :label="st('attackName')" />
        <q-select v-model="attackDraft.ability" :options="attackAbilityOptions" emit-value map-options dense outlined :label="st('attackAbility')" />
        <q-input v-model="attackDraft.damage" dense outlined :label="st('attackDamage')" :error="!parseDamage(attackDraft.damage)" :error-message="st('invalidDamage')" />
        <q-input v-model="attackDraft.damageType" dense outlined :label="st('attackDamageType')" />
        <q-input v-model.number="attackDraft.bonus" type="number" dense outlined :label="st('attackBonus')" />
        <q-toggle v-model="attackDraft.proficient" :label="st('attackProficient')" />
        <q-toggle v-model="attackDraft.addModifier" :label="st('attackAddMod')" />
        <div class="p5-form-foot">
          <q-btn flat dense no-caps :label="st('cancel')" @click="attackFormOpen = false" />
          <q-btn unelevated dense no-caps class="p5-ok" type="submit" :label="st('saveBtn')" :disable="!attackDraft.name.trim() || !parseDamage(attackDraft.damage)" />
        </div>
      </q-form>
    </div>

    <!-- Spells: casting numbers and slots -->
    <div v-show="tab === 'spells'" class="p5-panel" role="tabpanel">
      <p v-if="!spellAbility(s) && !grantedSpells(s).length" class="p5-faint">{{ st('notCaster') }}</p>
      <p v-if="spellsBlocked(s) && (spellAbility(s) || grantedSpells(s).length)" class="p5-warn-line"><q-icon name="mdi-alert-outline" />{{ armorUntrained(s) ? st('noSpellsArmor') : st('noSpellsRage') }}</p>
      <template v-else-if="spellAbility(s)">
        <div class="p5-spellstats">
          <div class="p5-sstat" :title="st('spellAbility')"><b class="p5-num">{{ st(`abbr.${spellAbility(s)}`) }}</b><span class="p5-cap">{{ st('spellAbilityShort') }}</span></div>
          <div class="p5-sstat dnd-spell-dc" :title="st('spellDc')"><b class="p5-num">{{ spellDc(s) }}</b><span class="p5-cap">{{ st('spellDcShort') }}</span></div>
          <button type="button" class="p5-sstat" :disabled="!canRoll || armorUntrained(s)" :aria-label="st('spellAttack')" @click="rollSpellAttack">
            <b class="p5-num"><Signed :v="spellAttack(s) ?? 0" /></b><span class="p5-cap">{{ st('spellAttack') }}</span>
          </button>
        </div>
        <div class="p5-slots">
          <div v-for="(count, i) in slots" :key="i" class="p5-slot dnd-slot-row">
            <span class="p5-slot-lv">{{ st('slotLevel', { n: i + 1 }) }}</span>
            <span class="p5-gems">
              <button v-for="p in count" :key="p" type="button" :class="{ used: p <= (s.spellSlotsUsed[i] ?? 0) }" :disabled="!canEdit"
                :aria-label="p <= (s.spellSlotsUsed[i] ?? 0) ? st('slotFree', { n: i + 1 }) : st('slotUse', { n: i + 1 })" @click="toggleSlot(i, p - 1)" />
            </span>
            <small>{{ count - Math.min(count, s.spellSlotsUsed[i] ?? 0) }} / {{ count }}</small>
          </div>
          <div v-if="pact" class="p5-slot dnd-slot-row" :title="st('pactRecharge')">
            <span class="p5-slot-lv">{{ st('pactMagic') }}</span>
            <span class="p5-gems pact">
              <button v-for="p in pact.count" :key="p" type="button" :class="{ used: p <= s.pactSlotsUsed }" :disabled="!canEdit"
                :aria-label="p <= s.pactSlotsUsed ? st('slotFree', { n: pact.level }) : st('slotUse', { n: pact.level })" @click="togglePact(p - 1)" />
            </span>
            <small>{{ st('slotLevel', { n: pact.level }) }}</small>
          </div>
        </div>
        <p v-if="pact" class="p5-faint">{{ st('pactRecharge') }}</p>
      </template>
      <Srd5eSpells v-if="tab === 'spells' && !spellsBlocked(s)" :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" :roll-d20="rollD20" :say="say" />
    </div>

    <!-- Features, coins, proficiencies, languages, notes -->
    <div v-show="tab === 'features'" class="p5-panel" role="tabpanel">
      <Srd5eFeatures :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" />
      <div class="p5-split">
        <div>
          <div class="p5-rule"><span>{{ st('ft.otherFeatures') }}</span></div>
          <p v-if="!s.features.length" class="p5-faint">{{ st('noFeatures') }}</p>
          <div v-for="f in s.features" :key="f.id" class="p5-feat">
            <div class="p5-feat-head">
              <button type="button" class="p5-feat-name" :aria-expanded="!!openFeatures[f.id]" @click="openFeatures[f.id] = !openFeatures[f.id]">
                <q-icon :name="openFeatures[f.id] ? 'expand_less' : 'expand_more'" size="16px" />{{ f.name }}
              </button>
              <span v-if="f.usesMax" class="p5-uses">
                <button v-for="p in f.usesMax" :key="p" type="button" :class="{ used: p <= f.used }" :disabled="!canEdit" :aria-label="st('useFeature', { name: f.name })" @click="toggleUse(f, p - 1)" />
              </span>
              <span v-if="f.recharge" class="p5-badge" :class="f.recharge">{{ st(`recharge.${f.recharge}`) }}</span>
              <template v-if="canEdit">
                <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: f.name })" @click="openFeature(f)" />
                <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: f.name })" @click="removeFeature(f.id)" />
              </template>
            </div>
            <p v-if="openFeatures[f.id] && f.text" class="p5-feat-text">{{ f.text }}</p>
          </div>
          <button v-if="canEdit && !featureFormOpen" type="button" class="p5-add" @click="openFeature()"><q-icon name="add" />{{ st('addFeature') }}</button>
          <q-form v-if="featureFormOpen" class="p5-form" @submit.prevent="saveFeature">
            <q-input v-model="featureDraft.name" dense outlined autofocus :label="st('featureName')" />
            <q-input v-model="featureDraft.text" type="textarea" autogrow dense outlined :label="st('featureText')" />
            <q-input v-model.number="featureDraft.usesMax" type="number" min="0" max="99" dense outlined :label="st('featureUses')" />
            <q-select v-model="featureDraft.recharge" :options="rechargeOptions" emit-value map-options dense outlined :label="st('featureRecharge')" />
            <div class="p5-form-foot">
              <q-btn flat dense no-caps :label="st('cancel')" @click="featureFormOpen = false" />
              <q-btn unelevated dense no-caps class="p5-ok" type="submit" :label="st('saveBtn')" :disable="!featureDraft.name.trim()" />
            </div>
          </q-form>
        </div>
        <div>
          <div class="p5-rule"><span>{{ st('currency') }}</span></div>
          <div class="p5-coins">
            <label v-for="c in COINS" :key="c" class="p5-coin" :class="c">
              <input v-if="canEdit" type="number" min="0" :value="s.currency[c]" :aria-label="st(`coins.${c}`)" @change="patch({ currency: { [c]: Number(($event.target as HTMLInputElement).value) } })">
              <i v-else>{{ s.currency[c] }}</i>
              <span>{{ st(`coins.${c}`) }}</span>
            </label>
          </div>
          <template v-for="key in (['training', 'languages', 'notes'] as const)" :key="key">
            <div class="p5-rule"><span>{{ st(key) }}</span></div>
            <textarea v-if="canEdit" v-model="drafts[key]" class="p5-text" rows="2" :aria-label="st(key)" @blur="commitText(key)" />
            <p v-else class="p5-text p5-text--ro">{{ s[key] || '—' }}</p>
          </template>
          <div v-if="canEdit" class="p5-adjust">
            <q-input :model-value="s.initiativeBonus" type="number" dense outlined :label="st('initiativeBonus')" @change="patch({ initiativeBonus: Number($event) })" />
            <q-input :model-value="s.speedBonus" type="number" step="5" dense outlined :label="st('speedBonus')" @change="patch({ speedBonus: Number($event) })" />
          </div>
        </div>
      </div>
    </div>

    <Srd5eWizard v-if="canEdit" v-model="wizardOpen" :sheet="s" :character-id="characterId" :token-id="tokenId" :can-roll="canRoll" :patch="patch" :send="send" />
    <Srd5eLevelUp v-if="canEdit" v-model="levelUpOpen" :sheet="s" :can-roll="canRoll" :patch="patch" :send="send" />

    <!-- Identity: class, level, species, background, XP -->
    <q-dialog v-model="identityOpen">
      <div class="seuil-dialog seuil-dialog--narrow" role="dialog" aria-labelledby="p5-identity-title">
        <SeuilDialogHead :title="st('identityTitle')" icon="mdi-shield-account" title-id="p5-identity-title" @close="identityOpen = false" />
        <div class="seuil-dialog-body p5-identity">
          <q-select :model-value="s.classKey" :options="classOptions" emit-value map-options outlined dark :label="st('class')" @update:model-value="patch({ classKey: $event })" />
          <q-input :model-value="s.level" type="number" min="1" max="20" outlined dark :label="st('level')" @change="patch({ level: Math.min(20, Math.max(1, Number($event) || 1)) })" />
          <q-toggle v-if="s.level >= 3" :model-value="s.subclass" :label="st('subclassToggle', { name: subclassName })" @update:model-value="patch({ subclass: $event })" />
          <q-select :model-value="s.speciesKey" :options="speciesOptions" emit-value map-options outlined dark :label="st('speciesLabel')" @update:model-value="patch({ speciesKey: $event, speciesOption: null })" />
          <q-select v-if="speciesOptionList.length" :model-value="s.speciesOption" :options="speciesOptionList" emit-value map-options outlined dark :label="st(`speciesOpt.${s.speciesKey}.label`)" @update:model-value="patch({ speciesOption: $event })" />
          <q-btn-toggle v-if="SPECIES[s.speciesKey].sizes.length > 1" :model-value="s.size" no-caps unelevated toggle-color="primary" :options="SPECIES[s.speciesKey].sizes.map((z) => ({ value: z, label: st(`sizeNames.${z}`) }))" @update:model-value="patch({ size: $event })" />
          <q-select :model-value="s.backgroundKey" :options="backgroundOptions" emit-value map-options outlined dark :label="st('background')" @update:model-value="patch({ backgroundKey: $event })" />
          <p class="p5-identity-info">{{ backgroundInfo }}</p>
          <q-input :model-value="s.xp" type="number" min="0" outlined dark :label="st('xp')" :hint="nextXp == null ? st('xpMax') : st('xpNext', { n: numberFormat.format(nextXp) })" @change="patch({ xp: Math.max(0, Number($event) || 0) })" />
        </div>
        <div class="seuil-dialog-foot">
          <q-btn unelevated no-caps class="seuil-dialog-ok" :label="st('done')" @click="identityOpen = false" />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<style scoped lang="scss">
/* ═══ Compact ═══ */
.dnd-compact { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--sh-ink); }
.dnd-compact-val { font-weight: 600; white-space: nowrap; }
.dnd-compact-ac { display: inline-flex; align-items: center; gap: 2px; color: var(--sh-ink-muted); }

/* Popup editors of the sheet (rendered in <body>, night look of the game) */
.dnd-pop-body { display: flex; flex-direction: column; gap: 8px; padding: 10px; min-width: 240px; max-width: 320px; }
.dnd-hint { color: var(--sh-ink-muted, #aeb9d3); font-size: 0.72rem; line-height: 1.3; }
.dnd-rolls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }

/* ═══ The parchment sheet ═══
   Its own colours (a theme for the game systems will add a night variant: same variables). */
.p5 {
  --paper: #efe0bd;
  --paper-2: #e6d3a8;
  --ink: #2a1c10;
  --ink-2: #5e4630;
  --ink-3: #8a7358;
  --line: rgba(74, 46, 20, 0.28);
  --crimson: #8e1f1f;
  --crimson-ink: #fff3e0;
  --gold: #a87a1f;
  --gold-hi: #d8a93b;
  --good: #2f6b34;
  --bad: #a3261d;
  --temp: #2f5f93;
  --frame: #3a2414;
  --seal: #f6ead0;
  --q-primary: #8e1f1f;
  position: relative;
  color: var(--ink);
  font: 14px/1.35 Inter, system-ui, sans-serif;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.35), transparent 60%),
    radial-gradient(ellipse at 100% 100%, rgba(120, 80, 30, 0.18), transparent 50%),
    radial-gradient(ellipse at 0% 100%, rgba(120, 80, 30, 0.14), transparent 45%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .08 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"),
    var(--paper);
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25), inset 0 0 40px rgba(110, 70, 25, 0.35), 0 0 0 3px var(--frame), 0 0 0 4px var(--gold);
  margin: 4px;
  padding: 14px 14px 18px;
}
.p5 button { font: inherit; color: inherit; }
.p5 button:disabled { cursor: default; }
.p5 :focus-visible { outline: 2px solid var(--crimson); outline-offset: 2px; }
.p5-title, .p5-ab-name, .p5-atk-name, .p5-feat-name, .p5-slot-lv, .p5-rule span, .p5-tabs button { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
.p5-num { font-family: Gloock, Georgia, serif; font-variant-numeric: lining-nums; }
/* Signs drawn by the Signed functional component (no scope attribute on its elements: :deep) */
.p5 :deep(.p5-sign) { font-family: Inter, sans-serif; font-weight: 600; font-size: 0.62em; vertical-align: 0.18em; margin-right: 1px; }
.p5-faint { color: var(--ink-3); font-size: 0.78rem; }
.p5-ico-n { display: none !important; }
.p5-corner { position: absolute; width: 34px; height: 34px; color: var(--gold); opacity: 0.8; pointer-events: none; }
.p5-corner.tl { top: 4px; left: 4px; }
.p5-corner.tr { top: 4px; right: 4px; transform: scaleX(-1); }
.p5-corner.bl { bottom: 4px; left: 4px; transform: scaleY(-1); }
.p5-corner.br { bottom: 4px; right: 4px; transform: scale(-1); }
.p5-seal-shape { fill: var(--seal); stroke: var(--gold); }
.p5-seal-inner { stroke: var(--line); }
.p5-cap { display: block; font-size: 0.58rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-2); font-weight: 600; }
.p5-cap-short { display: none; }
.p5-rule { display: flex; align-items: center; gap: 10px; margin: 14px 0 8px; color: var(--ink-2); }
.p5-rule::before, .p5-rule::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, var(--gold) 30%, var(--gold) 70%, transparent); opacity: 0.7; }
.p5-rule span { font-size: 1rem; letter-spacing: 0.04em; display: inline-flex; align-items: center; gap: 6px; }
.p5-rule span::before, .p5-rule span::after { content: '◆'; font-size: 0.5rem; color: var(--gold); }

/* Buttons of the sheet */
.p5-btn { border: 1px solid var(--line); background: var(--seal); border-radius: 8px; padding: 5px 10px; font-size: 0.76rem; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.p5-btn:not(:disabled):hover { border-color: var(--gold); }
.p5-btn:disabled { opacity: 0.5; }
.p5-btn .q-icon { font-size: 15px; }
.p5-btn.dmg { background: var(--crimson); color: var(--crimson-ink); border-color: transparent; }
.p5-btn.heal { background: var(--good); color: #fff; border-color: transparent; }
.p5-btn.ghost { background: transparent; }
.p5-btn.small { padding: 3px 8px; font-size: 0.7rem; }

/* ── 1. Banner ── */
.p5-banner { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 2px 22px 0 8px; }
.p5-crest { width: 58px; height: 66px; position: relative; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35)); }
.p5-crest svg { width: 100%; height: 100%; }
.p5-crest-fill { fill: var(--crimson); stroke: var(--gold); }
.p5-crest-inner { stroke: var(--gold-hi); opacity: 0.7; }
.p5-crest-icon { position: absolute; top: 15px; left: 50%; transform: translateX(-50%); font-size: 26px; color: #f6e7c4; }
.p5-crest-lv { position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); background: var(--gold); color: #1d1206; font: 700 0.68rem Inter, sans-serif; padding: 1px 7px; border-radius: 999px; box-shadow: 0 0 0 2px var(--paper); white-space: nowrap; }
.p5-title { margin: 0; font-size: 1.45rem; line-height: 1.05; letter-spacing: 0; }
.p5-line { color: var(--ink-2); font-size: 0.82rem; margin-top: 2px; }
.p5-line b { color: var(--ink); font-weight: 600; }
.p5 .p5-edit { margin-left: 8px; display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--gold); border-radius: 999px; background: var(--seal); color: var(--crimson); cursor: pointer; padding: 1px 9px 1px 7px; font-size: 0.74rem; font-weight: 600; vertical-align: 1px; }
.p5-edit .q-icon { font-size: 13px; }
.p5-edit:hover { background: var(--crimson); color: var(--crimson-ink); border-color: var(--crimson); }
.p5-grow { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.p5 .p5-grow .p5-edit { margin-left: 0; }
.p5 .p5-levelup { background: var(--crimson); color: var(--crimson-ink); border-color: var(--crimson); }
.p5 .p5-levelup:hover { background: var(--gold); border-color: var(--gold); color: #1d1206; }
.p5-adv { color: var(--good); font-size: 0.7rem; margin-left: 3px; cursor: help; }
.p5-qty { margin-left: 6px; font: 600 0.75rem Inter, sans-serif; color: var(--ink-2); }
.p5-xp { margin-top: 6px; display: flex; align-items: center; gap: 8px; font-size: 0.7rem; color: var(--ink-3); }
.p5-xp-track { flex: 1; max-width: 220px; height: 5px; background: var(--line); border-radius: 3px; overflow: hidden; }
.p5-xp-track i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold), var(--gold-hi)); }
.p5-insp { width: 50px; height: 50px; border-radius: 50%; border: 2px dashed var(--ink-3); background: transparent; cursor: pointer; display: grid; place-items: center; color: var(--ink-3); position: relative; transition: all 0.2s; }
.p5-insp .q-icon { font-size: 26px; }
.p5-insp small { position: absolute; bottom: -16px; font-size: 0.58rem; letter-spacing: 0.05em; text-transform: uppercase; white-space: nowrap; color: var(--ink-2); }
.p5-insp.on { border: 2px solid var(--gold-hi); background: radial-gradient(circle, #fff6c9 0%, var(--gold-hi) 45%, var(--gold) 100%); color: #3a2405; box-shadow: 0 0 14px rgba(216, 169, 59, 0.75); }

/* ── 2. Roll mode ── */
.p5-mode { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 8px; margin: 14px -4px 0; padding: 6px 4px; background: var(--paper); border-radius: 8px; }
.p5-mode-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 999px; overflow: hidden; background: var(--paper-2); }
.p5-mode-seg button { border: 0; background: none; padding: 5px 12px; font-size: 0.76rem; cursor: pointer; display: inline-flex; align-items: center; color: var(--ink-2); }
.p5-mode-seg button + button { border-left: 1px solid var(--line); }
.p5-mode-seg button.dis:not(.on) { color: var(--bad); }
.p5-mode-seg button.adv:not(.on) { color: var(--good); }
.p5-mode-seg button.on.dis { background: var(--bad); color: #fff; }
.p5-mode-seg button.on.normal { background: var(--ink); color: var(--paper); }
.p5-mode-seg button.on.adv { background: var(--good); color: #fff; }
.p5-mode-hint { font-size: 0.66rem; color: var(--ink-3); }
.p5-mode-hint kbd { font: 600 0.62rem Inter, sans-serif; padding: 0 4px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; background: var(--paper-2); color: var(--ink-2); }
.p5.mode-adv .p5-row-roll:not(:disabled):hover, .p5.mode-adv .p5-roll:not(:disabled):hover, .p5.mode-adv .p5-medal-btn:not(:disabled):hover { box-shadow: 0 0 0 2px var(--good); }
.p5.mode-dis .p5-row-roll:not(:disabled):hover, .p5.mode-dis .p5-roll:not(:disabled):hover, .p5.mode-dis .p5-medal-btn:not(:disabled):hover { box-shadow: 0 0 0 2px var(--bad); }

/* ── 3. Vitals ── */
.p5-vitals { display: grid; grid-template-columns: 92px 1fr 92px; gap: 10px; align-items: stretch; margin-top: 10px; }
.p5-shield, .p5-init { position: relative; display: grid; place-items: center; border: 0; background: none; padding: 0; min-height: 96px; }
button.p5-shield, .p5-init:not(:disabled) { cursor: pointer; }
.p5-shield svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.p5-init svg { position: absolute; inset: 4px; width: calc(100% - 8px); height: calc(100% - 8px); }
.p5-in { position: relative; text-align: center; }
.p5-shield .p5-in { margin-top: -6px; }
.p5-big { font-size: 2.1rem; line-height: 1; display: block; }
button.p5-shield:hover .p5-seal-shape, .p5-init:not(:disabled):hover .p5-seal-shape { stroke: var(--crimson); }
.p5-hp { background: var(--paper-2); border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px 9px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3); min-width: 0; }
.p5-hp-top { display: flex; align-items: center; gap: 6px; }
.p5-hp-cap { flex: 1; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.p5-hp-long { display: none; }
@container sheet (min-width: 640px) { .p5-hp-long { display: inline; } .p5-hp-short { display: none; } }
.p5-heart { color: #c8372c; font-size: 14px; }
.p5-hp-val { font-size: 1.9rem; line-height: 1; white-space: nowrap; }
.p5-hp-val small { font-size: 1rem; color: var(--ink-2); }
.p5-hp-max { border: 0; background: none; padding: 0; font: inherit; color: inherit; }
button.p5-hp-max { cursor: pointer; text-decoration: underline dotted var(--ink-3); }
.p5-temp { display: inline-flex; align-items: center; gap: 2px; font: 600 0.74rem Inter, sans-serif; color: var(--temp); padding: 1px 7px; border: 1px solid currentColor; border-radius: 999px; background: none; white-space: nowrap; }
button.p5-temp { cursor: pointer; }
.p5-temp .q-icon { font-size: 11px; }
.p5-temp.empty { opacity: 0.5; border-style: dashed; }
span.p5-temp.empty { display: none; }
.p5-hp-bar { position: relative; height: 12px; margin: 7px 0 8px; border-radius: 6px; background: rgba(60, 30, 10, 0.22); overflow: hidden; box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35); }
.p5-hp-bar i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(180deg, #c8372c, #8e1f1f); border-radius: 6px; transition: width 0.35s; }
.p5-hp-bar i::after { content: ''; position: absolute; inset: 1px 2px auto; height: 3px; border-radius: 3px; background: rgba(255, 255, 255, 0.35); }
.p5-hp-bar em { position: absolute; top: 0; bottom: 0; right: 0; background: repeating-linear-gradient(135deg, var(--temp) 0 4px, color-mix(in srgb, var(--temp) 70%, white) 4px 8px); }
.p5-hp-act, .p5-death-heal { display: flex; gap: 6px; align-items: center; }
.p5-hp-act input, .p5-death-heal input { width: 64px; min-width: 0; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--seal); color: var(--ink); font: 600 0.9rem Inter, sans-serif; text-align: center; }
.p5-death { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 10px; border-radius: 10px; background: linear-gradient(180deg, rgba(40, 10, 10, 0.88), rgba(20, 5, 5, 0.92)); color: #f5e6d3; }
.p5-skull { font-size: 28px; color: #e9d7bd; }
.p5-death-col { display: flex; flex-direction: column; gap: 3px; font-size: 0.64rem; text-transform: uppercase; letter-spacing: 0.06em; color: #d8c3a5; }
.p5-pips { display: inline-flex; gap: 5px; }
.p5-pips i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #8a7358; }
.p5-pips.ok i.on { background: #6fd38a; border-color: #6fd38a; box-shadow: 0 0 6px #6fd38a; }
.p5-pips.ko i.on { background: #ff6b5b; border-color: #ff6b5b; box-shadow: 0 0 6px #ff6b5b; }
.p5-death .ok { color: #6fd38a; }
.p5-death .ko { color: #ff6b5b; }
.p5-death-roll { margin-left: auto; background: #d8a93b; color: #2a1a05; border: 0; font-weight: 600; }
.p5-death-heal { flex-basis: 100%; }
.p5-death-heal input { flex: 1; background: rgba(255, 255, 255, 0.92); }
.p5-dead { color: var(--bad); font-weight: 700; }
.p5-death .p5-dead { color: #ff6b5b; margin-left: auto; }
.p5-stable { color: #6fd38a; margin-left: auto; }

.p5-seals { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.p5-seal { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--seal); border: 1px solid var(--line); font-size: 0.72rem; color: var(--ink-2); }
.p5-seal .q-icon { font-size: 13px; color: var(--gold); }
.p5-seal b { font-size: 1rem; color: var(--ink); font-weight: 400; }
.p5-seal.tag { background: transparent; border-style: dashed; }
.p5-conc { cursor: pointer; border-color: var(--gold); color: var(--ink); }
.p5-conc.check { border-color: var(--crimson); color: var(--crimson); box-shadow: 0 0 0 1px var(--crimson) inset; }
.p5-conc.check b { color: var(--crimson); font-size: 0.8rem; font-weight: 700; }

/* ── 4. Endurance ── */
.p5-endure { display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; align-items: center; margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; }
.p5-endure-rows { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.p5-endure-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.74rem; color: var(--ink-2); }
.p5-lab { min-width: 78px; font-weight: 600; color: var(--ink); display: inline-flex; align-items: center; gap: 5px; }
.p5-lab .q-icon { color: var(--ink-2); font-size: 14px; }
.p5-dice { display: inline-flex; flex-wrap: wrap; gap: 3px; max-width: 200px; }
.p5-dice i { width: 14px; height: 14px; background: var(--ink-2); clip-path: polygon(50% 0, 100% 38%, 82% 100%, 18% 100%, 0 38%); }
.p5-dice i.used { background: var(--line); }
.p5-exh { display: inline-flex; align-items: center; gap: 3px; }
.p5-exh button { width: 16px; height: 9px; padding: 0; border-radius: 2px; border: 1px solid var(--ink-3); background: transparent; }
.p5-exh button:not(:disabled) { cursor: pointer; }
.p5-exh button:last-child { width: 11px; height: 11px; border-radius: 50%; }
.p5-exh button.on { background: var(--bad); border-color: var(--bad); }
.p5-rests { display: flex; flex-direction: column; gap: 5px; }

/* ── 5. Tabs ── */
.p5-tabs { display: flex; gap: 2px; margin-top: 16px; border-bottom: 2px solid var(--line); }
.p5-tabs button { flex: 1; border: 0; background: none; padding: 8px 4px 7px; cursor: pointer; font-size: 0.92rem; color: var(--ink-3); display: inline-flex; flex-direction: column; align-items: center; gap: 2px; position: relative; }
.p5-tabs button .q-icon { font-size: 18px; }
.p5-tabs button:hover { color: var(--ink-2); }
.p5-tabs button.on { color: var(--crimson); }
.p5-tabs button.on::after { content: ''; position: absolute; left: 15%; right: 15%; bottom: -2px; height: 2px; background: currentColor; }
.p5-panel { padding-top: 12px; }

/* Abilities */
.p5-abilities { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.p5-ab { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px 4px; background: var(--paper-2); border: 1px solid var(--line); border-radius: 12px; transition: border-color 0.15s, box-shadow 0.15s; min-width: 0; }
.p5-ab.hl { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold); }
.p5-medal { position: relative; width: 56px; height: 56px; }
.p5-medal-btn { position: relative; width: 100%; height: 100%; border: 0; padding: 0; background: none; border-radius: 50%; }
.p5-medal-btn:not(:disabled) { cursor: pointer; }
.p5-medal-btn svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.p5-medal-btn:not(:disabled):hover .p5-seal-shape { stroke: var(--crimson); }
.p5-mod { position: relative; display: block; font-size: 1.55rem; line-height: 56px; text-align: center; }
.p5-score { position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%); min-width: 26px; padding: 0 5px; border-radius: 999px; background: var(--seal); border: 1px solid var(--gold); font: 600 0.64rem/14px Inter, sans-serif; color: var(--ink); }
button.p5-score { cursor: pointer; }
.p5-ab-name { margin-top: 6px; font-size: 0.88rem; text-align: center; line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.p5-ab-name small { display: block; font: 600 0.56rem Inter, sans-serif; letter-spacing: 0.1em; color: var(--ink-3); }
.p5-row { display: flex; align-items: center; gap: 7px; padding: 0 4px; border-radius: 6px; font-size: 0.8rem; }
.p5-row.hl { background: color-mix(in srgb, var(--gold) 16%, transparent); }
.p5-row-roll { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 3px 4px; border: 0; border-radius: 6px; background: none; text-align: left; }
.p5-row-roll:not(:disabled) { cursor: pointer; }
.p5-row-roll:not(:disabled):hover { background: rgba(255, 255, 255, 0.3); }
.p5-name { flex: 1; min-width: 0; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.p5-bonus { font-size: 1rem; min-width: 26px; text-align: right; color: var(--ink-2); }
.p5-row.prof .p5-name, .p5-row.prof .p5-bonus, .p5-row.exp .p5-name, .p5-row.exp .p5-bonus { color: var(--ink); font-weight: 600; }
.p5-row.save { width: 100%; margin-top: 2px; border-top: 1px dotted var(--line); border-radius: 0 0 8px 8px; justify-content: center; font-size: 0.72rem; padding-top: 2px; }
.p5-row.save .p5-row-roll { flex: none; }
.p5-row.save .p5-name { flex: none; font-style: italic; }
.p5-mark { display: inline-block; width: 12px; height: 12px; flex: none; transform: rotate(45deg); border: 1.5px solid var(--ink-3); border-radius: 2px; background: transparent; padding: 0; }
button.p5-mark:not(:disabled) { cursor: pointer; }
button.p5-mark:not(:disabled):hover { border-color: var(--crimson); }
.p5-row.prof .p5-mark, .p5-legend .prof .p5-mark { background: var(--gold); border-color: var(--gold); }
.p5-row.exp .p5-mark, .p5-legend .exp .p5-mark { background: var(--crimson); border-color: var(--gold-hi); box-shadow: 0 0 0 2px var(--paper-2), 0 0 0 3.5px var(--gold); }
.p5-skills { list-style: none; margin: 0; padding: 0; columns: 2; column-gap: 14px; }
.p5-skills .p5-row { break-inside: avoid; }
.p5-skills .p5-row.first:not(:first-child) { margin-top: 4px; }
.p5-src { font-size: 0.58rem; color: var(--ink-3); border: 1px solid var(--line); border-radius: 4px; padding: 0 3px; }
.p5-abbr { font: 600 0.56rem Inter, sans-serif; letter-spacing: 0.08em; color: var(--ink-3); }
.p5-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-top: 10px; font-size: 0.68rem; color: var(--ink-3); }
.p5-legend > span { display: inline-flex; align-items: center; gap: 7px; }
.p5-legend .p5-mark { width: 10px; height: 10px; }

/* Combat */
.p5-atk { display: grid; grid-template-columns: 34px 1fr auto auto auto; gap: 8px; align-items: center; padding: 8px 10px; background: var(--paper-2); border: 1px solid var(--line); border-radius: 10px; margin-bottom: 8px; }
.p5-atk-ico { width: 34px; height: 34px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-size: 18px; }
.p5-atk-name { font-size: 1rem; line-height: 1.1; min-width: 0; overflow-wrap: anywhere; }
.p5-atk-name small { display: block; font: 0.68rem Inter, sans-serif; color: var(--ink-3); }
.p5-atk-edit { display: inline-flex; color: var(--ink-3); }
.p5-roll { display: inline-flex; flex-direction: column; align-items: center; min-width: 64px; padding: 4px 10px; border-radius: 9px; border: 1px solid var(--line); background: var(--seal); }
.p5-roll:not(:disabled) { cursor: pointer; }
.p5-roll b { font-size: 1.15rem; font-weight: 400; line-height: 1.05; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.p5-roll-cap { font-size: 0.56rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); font-weight: 600; }
.p5-roll:not(:disabled):hover { border-color: var(--gold); }
.p5-roll.crit { background: linear-gradient(180deg, #ffe9a8, #d8a93b); border-color: #a87a1f; color: #2a1a05; box-shadow: 0 0 12px rgba(216, 169, 59, 0.7); animation: p5-glow 1.6s ease-in-out infinite; }
.p5-roll.crit .p5-roll-cap { color: #5a3a08; }
@keyframes p5-glow { 50% { box-shadow: 0 0 4px rgba(216, 169, 59, 0.4); } }
.p5-add { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; padding: 8px; border: 1px dashed var(--ink-3); border-radius: 10px; background: none; color: var(--ink-2); cursor: pointer; font-size: 0.78rem; margin-bottom: 8px; }
.p5-add:hover { border-color: var(--crimson); color: var(--crimson); }
.p5-form { display: flex; flex-direction: column; gap: 6px; padding: 10px; margin-bottom: 8px; border: 1px solid var(--gold); border-radius: 10px; background: var(--seal); }
.p5-form :deep(.q-field__native), .p5-form :deep(.q-field__label), .p5-form :deep(.q-toggle__label) { color: var(--ink); }
.p5-form :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }
.p5-form-foot { display: flex; justify-content: flex-end; gap: 6px; }
.p5-ok { background: var(--crimson); color: var(--crimson-ink); }

.p5-dis { display: inline-grid; place-items: center; min-width: 15px; height: 15px; padding: 0 2px; border-radius: 4px; background: var(--bad); color: #fff; font: 700 0.55rem/1 Inter, sans-serif; cursor: help; }
.p5-dis--corner { position: absolute; top: -4px; right: -4px; }
.p5-equip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-equip-armor { flex: 1 1 220px; min-width: 0; }
.p5-equip-ro { margin: 0; font-weight: 600; }
.p5-equip-ac { flex-basis: 100%; margin: 0; font-size: 0.78rem; color: var(--ink-2); display: flex; align-items: center; gap: 4px; }
.p5-equip-ac b { font-size: 1.05rem; color: var(--ink); font-weight: 400; }
.p5-warn { flex-basis: 100%; list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.p5-warn li, .p5-warn-line { display: flex; align-items: flex-start; gap: 5px; font-size: 0.74rem; color: var(--bad); }
.p5-warn-line { margin: 0 0 10px; }
.p5-equip :deep(.q-field__native), .p5-equip :deep(.q-field__label), .p5-equip :deep(.q-toggle__label), .p5-add-weapon :deep(.q-field__native), .p5-add-weapon :deep(.q-field__label), .p5-add-weapon :deep(.q-field__prepend) { color: var(--ink); }
.p5-equip :deep(.q-field--outlined .q-field__control::before), .p5-add-weapon :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }
.p5-add-weapon { margin: 2px 0 8px; }
.p5-mastery-count { margin: -2px 0 8px; display: flex; align-items: center; gap: 5px; font-size: 0.74rem; color: var(--ink-2); }
.p5-mastery-count .q-icon { color: var(--gold); }
.p5-weapon { display: flex; flex-wrap: wrap; align-items: center; }
.p5-weapon-main { flex: 1 1 180px; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.p5-weapon-rolls { display: flex; flex-wrap: wrap; gap: 6px; }
.p5-weapon-rolls .p5-roll { position: relative; }
.p5-props { display: flex; flex-wrap: wrap; gap: 4px; }
.p5-prop { font-size: 0.62rem; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--line); color: var(--ink-2); background: var(--seal); cursor: help; }
.p5-prop--warn { border-color: var(--bad); color: var(--bad); }
.p5 .p5-mastery { display: inline-flex; align-items: center; gap: 3px; font-size: 0.62rem; font-weight: 600; padding: 1px 7px; border-radius: 999px; border: 1px dashed var(--gold); color: var(--ink-3); background: transparent; }
button.p5-mastery:not(:disabled) { cursor: pointer; }
button.p5-mastery:not(:disabled):hover { border-style: solid; color: var(--ink); }
.p5-mastery.on { border-style: solid; background: linear-gradient(180deg, #ffe9a8, var(--gold-hi)); color: #3a2405; }
.p5-mastery.off { opacity: 0.45; }
.p5-mastery .q-icon { font-size: 11px; }

/* Spells */
.p5-spellstats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
.p5-sstat { text-align: center; padding: 10px 4px 8px; border-radius: 12px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-sstat b { display: block; font-size: 1.7rem; font-weight: 400; line-height: 1; margin-bottom: 3px; }
button.p5-sstat:not(:disabled) { cursor: pointer; }
button.p5-sstat:not(:disabled):hover { border-color: var(--gold); }
.p5-slots { display: flex; flex-direction: column; gap: 6px; }
.p5-slot { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-slot-lv { font-size: 1rem; min-width: 60px; }
.p5-gems { display: inline-flex; flex-wrap: wrap; gap: 7px; }
.p5-gems button { width: 16px; height: 16px; padding: 0; border: 0; transform: rotate(45deg); border-radius: 3px; background: radial-gradient(circle at 30% 30%, #ffb3d1, #7d2a8c 70%); box-shadow: 0 0 6px rgba(160, 60, 180, 0.6); }
.p5-gems.pact button { background: radial-gradient(circle at 30% 30%, #b3ffe4, #1f7a5c 70%); box-shadow: 0 0 6px rgba(40, 160, 120, 0.6); }
.p5-gems button:not(:disabled) { cursor: pointer; }
.p5-gems button.used { background: transparent; border: 1.5px solid var(--ink-3); box-shadow: none; }
.p5-slot small { margin-left: auto; color: var(--ink-3); font-size: 0.68rem; white-space: nowrap; }

/* Features */
.p5-feat { padding: 8px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); margin-bottom: 8px; }
.p5-feat-head { display: flex; align-items: center; gap: 8px; }
.p5-feat-name { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 2px; border: 0; background: none; padding: 0; font-size: 1rem; text-align: left; cursor: pointer; }
.p5-feat-text { margin: 5px 0 0; font-size: 0.78rem; color: var(--ink-2); white-space: pre-wrap; }
.p5-uses { display: inline-flex; gap: 4px; }
.p5-uses button { width: 12px; height: 12px; padding: 0; border-radius: 50%; background: var(--gold); border: 1px solid var(--gold); }
.p5-uses button:not(:disabled) { cursor: pointer; }
.p5-uses button.used { background: transparent; border-color: var(--ink-3); }
.p5-badge { font-size: 0.6rem; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--gold); color: var(--ink-2); white-space: nowrap; }
.p5-badge.long { background: var(--ink); color: var(--paper); border-color: transparent; }
.p5-coins { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.p5-coin { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 0.62rem; color: var(--ink-3); text-transform: uppercase; letter-spacing: 0.06em; }
.p5-coin input, .p5-coin i { width: 44px; height: 44px; border-radius: 50%; border: 0; text-align: center; font: 1rem Gloock, Georgia, serif; font-style: normal; color: #2a1a05; display: grid; place-items: center; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.2), inset 0 2px 0 rgba(255, 255, 255, 0.45); -moz-appearance: textfield; }
.p5-coin input::-webkit-inner-spin-button, .p5-coin input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.p5-coin.cp input, .p5-coin.cp i { background: #c57b4a; }
.p5-coin.sp input, .p5-coin.sp i { background: #cfd3d8; }
.p5-coin.ep input, .p5-coin.ep i { background: #b9c7a6; }
.p5-coin.gp input, .p5-coin.gp i { background: #e6bf4c; }
.p5-coin.pp input, .p5-coin.pp i { background: #e9edf2; }
.p5-text { display: block; width: 100%; margin: 0; padding: 8px 10px; border-radius: 10px; background: var(--seal); border: 1px solid var(--line); font: 0.8rem/1.4 Inter, sans-serif; color: var(--ink); resize: vertical; field-sizing: content; min-height: 44px; }
.p5-text--ro { white-space: pre-wrap; color: var(--ink-2); }
.p5-adjust { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 12px; }
.p5-adjust :deep(.q-field__native), .p5-adjust :deep(.q-field__label) { color: var(--ink); }
.p5-adjust :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }

/* Identity window (night "Le Seuil" look, rendered in <body>) */
.p5-identity { display: flex; flex-direction: column; gap: 12px; }
.p5-identity-info { margin: -4px 0 0; font-size: 0.75rem; color: var(--sd-ink-muted, #aeb9d3); }

/* ── Widths: the sheet adapts to its own width (window, combat panel, phone) ── */
@container sheet (min-width: 760px) {
  .p5-split { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
}
@container sheet (max-width: 540px) {
  .p5-abilities { grid-template-columns: repeat(3, 1fr); }
  .p5-mode-hint { display: none; }
}
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-lbl { display: none !important; }
  .p5-ico-n { display: inline-flex !important; }
  .p5 { padding: 12px 10px 14px; margin: 3px; }
  .p5-banner { position: relative; grid-template-columns: auto 1fr; padding: 0 40px 0 4px; gap: 10px; }
  .p5-crest { width: 46px; height: 52px; }
  .p5-crest-icon { top: 11px; font-size: 20px; }
  .p5-title { font-size: 1.25rem; }
  .p5-insp { position: absolute; top: 0; right: 0; width: 36px; height: 36px; }
  .p5-insp .q-icon { font-size: 20px; }
  .p5-insp small { display: none; }
  .p5-mode { margin-top: 10px; }
  .p5-mode-seg { flex: 1; }
  .p5-mode-seg button { flex: 1; justify-content: center; padding: 5px 0; font-weight: 600; }
  .p5-vitals { grid-template-columns: 62px 1fr 62px; gap: 6px; }
  .p5-shield { min-height: 72px; height: 72px; align-self: center; }
  .p5-init { min-height: 64px; height: 64px; align-self: center; }
  .p5-big { font-size: 1.55rem; }
  .p5-cap-long { display: none; }
  .p5-cap-short { display: block; }
  .p5-hp { padding: 6px 7px 7px; border-radius: 10px; }
  .p5-hp-val { font-size: 1.45rem; }
  .p5-hp-val small { font-size: 0.85rem; }
  .p5-temp { padding: 0 5px; }
  .p5-hp-bar { height: 9px; margin: 5px 0 6px; }
  .p5-hp-act { gap: 4px; }
  .p5-hp-act input { width: 0; flex: 1; padding: 4px; }
  .p5-hp-act .p5-btn { padding: 5px 9px; }
  .p5-death { padding: 6px 8px; gap: 8px; }
  .p5-skull { font-size: 22px; }
  .p5-death-col { flex-direction: row; align-items: center; gap: 4px; }
  .p5-death-roll { margin-left: 0; width: 100%; justify-content: center; }
  .p5-seals { flex-wrap: nowrap; gap: 4px; justify-content: space-between; }
  .p5-seal { padding: 3px 7px; gap: 4px; white-space: nowrap; }
  .p5-seal b { font-size: 0.92rem; }
  .p5-endure { padding: 6px 8px; gap: 6px; }
  .p5-lab { min-width: 0; }
  .p5-endure-row { gap: 6px; }
  .p5-rests { gap: 4px; }
  .p5-rests .p5-btn { padding: 6px 8px; }
  .p5-tabs { margin-top: 12px; }
  .p5-tabs button { flex-direction: row; justify-content: center; gap: 5px; padding: 8px 2px; }
  .p5-tabs button .q-icon { font-size: 20px; }
  .p5-tab-lbl { display: none; font-size: 0.85rem; }
  .p5-tabs button.on { flex: 2.2; }
  .p5-tabs button.on .p5-tab-lbl { display: inline; }
  .p5-abilities { gap: 6px; }
  .p5-medal { width: 46px; height: 46px; }
  .p5-mod { line-height: 46px; font-size: 1.25rem; }
  .p5-score { font-size: 0.58rem; line-height: 12px; bottom: -5px; min-width: 22px; }
  .p5-ab-name { font-size: 0.8rem; }
  .p5-skills { column-gap: 8px; }
  .p5-row { gap: 5px; padding: 0 2px; font-size: 0.72rem; }
  .p5-row-roll { gap: 4px; padding: 3px 2px; }
  .p5-bonus { font-size: 0.9rem; min-width: 20px; }
  .p5-src, .p5-abbr { display: none; }
  .p5-mark { width: 10px; height: 10px; }
  .p5-atk { grid-template-columns: 1fr auto auto; padding: 6px 8px; gap: 6px; }
  .p5-atk-ico { display: none; }
  .p5-atk-edit { grid-column: 1 / -1; justify-self: end; margin-top: -4px; }
  .p5-roll { min-width: 0; padding: 4px 8px; }
  .p5-roll-cap { display: none; }
  .p5-roll b { font-size: 1rem; }
  .p5-roll .q-icon { font-size: 13px; opacity: 0.7; }
  .p5-spellstats { gap: 6px; }
  .p5-sstat b { font-size: 1.35rem; }
  .p5-coins { gap: 2px; }
  .p5-coin input, .p5-coin i { width: 40px; height: 40px; }
}
@media (pointer: coarse) {
  @container sheet (max-width: 420px) {
    .p5-mark { width: 16px; height: 16px; }
    .p5-gems button { width: 20px; height: 20px; }
    .p5-exh button { width: 22px; height: 14px; }
  }
}
@media (prefers-reduced-motion: reduce) {
  .p5-roll.crit { animation: none; }
  .p5-hp-bar i, .p5-insp { transition: none; }
}
.p5.still .p5-roll.crit { animation: none; }
.p5.still .p5-hp-bar i, .p5.still .p5-insp { transition: none; }
</style>
