<script setup lang="ts">
// Guided creation of a 5E character (SRD 5.2.1, "Character Creation"): class, origin (background, species,
// languages), ability scores (Standard Array, Point Cost or 4d6, then the background's +2/+1 or +1/+1/+1),
// skills and level 1 choices, starting equipment (A or B), summary. Creates a level 1 character.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSystemI18n } from '../core/useSystemI18n'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel'
import { InventoryStore } from 'src/stores/inventory'
import { CharacterStore } from 'src/stores/character'
import { apiErrorMessage } from 'src/plugin/apiError'
import notify from 'src/plugin/notify'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import {
  ABILITIES, BACKGROUNDS, BACKGROUND_KEYS, CLASSES, CLASS_KEYS, SKILL_KEYS, SPECIES, SPECIES_KEYS,
  type Ability, type ArmorKey, type BackgroundKey, type ClassKey, type Skill, type SpeciesKey, type WeaponKey,
} from './data'
import {
  ARRAY_BY_CLASS, BACKGROUND_EQUIPMENT, BACKGROUND_FEAT, CLASS_EQUIPMENT, FEATS, POINT_BUDGET, POINT_COST, SPECIES_OPTIONS, STANDARD_ARRAY,
  DRAGON_DAMAGE, featureChoices, speciesChoices, type ChoiceDef, type FeatData, type FeatKey, type Gear,
} from './progression'
import { computeAc, modOf, pvMaxOf, signed } from './rules'
import { useSrdTexts } from './texts'
import Srd5eChoice from './Srd5eChoice.vue'
import type { Srd5eFeat, Srd5eSheet, Srd5eWeapon } from './types'

const props = defineProps<{
  modelValue: boolean
  sheet: Srd5eSheet
  characterId: number | string
  tokenId?: string | null | undefined
  canRoll: boolean
  patch: (fields: Partial<Record<keyof Srd5eSheet, unknown>>) => Promise<void>
  send: (formula: string, label: string) => Promise<ChatMessageDto | null>
}>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { st } = useSystemI18n('srd5e')
const { locale } = useI18n()
const { nameOf, textOf } = useSrdTexts()
const inventory = InventoryStore()
const characters = CharacterStore()

const STEPS = ['class', 'origin', 'abilities', 'choices', 'equipment', 'summary'] as const
type Step = (typeof STEPS)[number]
const step = ref<Step>('class')
const stepIndex = computed(() => STEPS.indexOf(step.value))

type Method = 'standard' | 'pointBuy' | 'random'
const d = reactive({
  classKey: null as ClassKey | null,
  backgroundKey: null as BackgroundKey | null,
  speciesKey: null as SpeciesKey | null,
  speciesOption: null as string | null,
  size: 'medium' as 'small' | 'medium',
  languages: [] as string[],
  method: 'standard' as Method,
  pool: [...STANDARD_ARRAY] as number[],
  /** Index in the pool given to each ability (Standard Array, Random Generation). */
  assign: Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>,
  /** Point Cost scores. */
  points: Object.fromEntries(ABILITIES.map((a) => [a, 8])) as Record<Ability, number>,
  bonusMode: 'two' as 'two' | 'three',
  plus2: null as Ability | null,
  plus1: null as Ability | null,
  classSkills: [] as string[],
  choices: {} as Record<string, string[]>,
  style: [] as string[],
  versatile: null as FeatKey | null,
  classEquip: 0,
  bgEquip: 0,
})
const busy = ref(false)

/** Starts again from the sheet (class, background, species already chosen there). */
watch(() => props.modelValue, (open) => {
  if (!open) return
  step.value = 'class'
  Object.assign(d, {
    classKey: null, backgroundKey: null, speciesKey: null, speciesOption: null, size: 'medium', languages: [], method: 'standard',
    pool: [...STANDARD_ARRAY], assign: Object.fromEntries(ABILITIES.map((a) => [a, null])), points: Object.fromEntries(ABILITIES.map((a) => [a, 8])),
    bonusMode: 'two', plus2: null, plus1: null, classSkills: [], choices: {}, style: [], versatile: null, classEquip: 0, bgEquip: 0,
  })
})
const close = () => emit('update:modelValue', false)
// Persistent (a click beside it must not lose the choices): Escape by hand, not while a list is open.
useEscapeToCancel(close, () => !props.modelValue || !!document.querySelector('.q-menu'))
const filled = computed(() => props.sheet.created || props.sheet.level > 1 || props.sheet.weapons.length > 0 || Object.keys(props.sheet.skills).length > 0)

// ── Step 1: class ──────────────────────────────────────────────────────

const CLASS_ICONS: Record<ClassKey, string> = {
  barbarian: 'mdi-axe', bard: 'mdi-music', cleric: 'mdi-white-balance-sunny', druid: 'mdi-leaf', fighter: 'mdi-sword-cross',
  monk: 'mdi-hand-back-right', paladin: 'mdi-sword', ranger: 'mdi-bow-arrow', rogue: 'mdi-knife-military',
  sorcerer: 'mdi-fire', warlock: 'mdi-eye', wizard: 'mdi-wizard-hat',
}
function pickClass(k: ClassKey) {
  if (d.classKey === k) return
  d.classKey = k
  d.classSkills = []
  d.choices = Object.fromEntries(Object.entries(d.choices).filter(([key]) => key.startsWith('trait.')))
  d.style = []
  d.classEquip = 0
}
const classInfo = (k: ClassKey) => {
  const c = CLASSES[k]
  return [
    `${st('wiz.hitDie')} d${c.hitDie}`,
    `${st('wiz.saves')} : ${c.saves.map((a) => st(`abbr.${a}`)).join(', ')}`,
    `${st('wiz.armor')} : ${c.armor.length ? c.armor.map((a) => st(`armorCats.${a}`)).join(', ') : st('wiz.none')}${c.shields ? `, ${st('shieldsTrain')}` : ''}`,
    `${st('wiz.weapons')} : ${st(`weaponTrain.${c.martial ?? 'simple'}`)}`,
    c.caster ? `${st('wiz.spells')} : ${st(`abilities.${c.spellAbility}`)}${c.caster === 'pact' ? ` (${st('wiz.spellsPact')})` : ''}` : st('wiz.noSpells'),
  ]
}

// ── Step 2: origin ─────────────────────────────────────────────────────

function pickSpecies(k: SpeciesKey) {
  if (d.speciesKey === k) return
  d.speciesKey = k
  d.speciesOption = null
  d.size = SPECIES[k].sizes[0]
  d.versatile = null
  d.choices = Object.fromEntries(Object.entries(d.choices).filter(([key]) => !key.startsWith('trait.')))
}
const speciesOptions = computed(() => (d.speciesKey ? SPECIES_OPTIONS[d.speciesKey] ?? [] : []))
const speciesInfo = (k: SpeciesKey) => {
  const sp = SPECIES[k]
  const speed = locale.value === 'fr' ? `${(sp.speed / 5) * 1.5} m`.replace('.', ',') : `${sp.speed} ft.`
  return `${st('speed')} ${speed} · ${sp.sizes.map((z) => st(`sizes.${z}`)).join('/')}${sp.darkvision ? ` · ${st('darkvisionLabel')}` : ''}`
}
const optionInfo = (o: string) => (d.speciesKey === 'dragonborn' ? st('speciesOptInfo.dragon', { damage: st(`opt.damage.${DRAGON_DAMAGE[o]}`) })
  : ['drow', 'highElf', 'woodElf', 'abyssal', 'chthonic', 'infernal'].includes(o) ? st(`speciesOptInfo.${o}`) : '')
const traitsOf = (k: SpeciesKey) => TRAITS[k].map((t) => nameOf(`trait.${k}.${t}`)).filter(Boolean).join(' · ')
const TRAITS: Record<SpeciesKey, string[]> = {
  dragonborn: ['draconicAncestry', 'breathWeapon', 'damageResistance', 'darkvision', 'draconicFlight'],
  dwarf: ['darkvision', 'dwarvenResilience', 'dwarvenToughness', 'stonecunning'],
  elf: ['darkvision', 'elvenLineage', 'feyAncestry', 'keenSenses', 'trance'],
  gnome: ['darkvision', 'gnomishCunning', 'gnomishLineage'],
  goliath: ['giantAncestry', 'largeForm', 'powerfulBuild'],
  halfling: ['brave', 'halflingNimbleness', 'luck', 'naturallyStealthy'],
  human: ['resourceful', 'skillful', 'versatile'],
  orc: ['adrenalineRush', 'darkvision', 'relentlessEndurance'],
  tiefling: ['darkvision', 'fiendishLegacy', 'otherworldlyPresence'],
}
const bgInfo = (k: BackgroundKey) => {
  const b = BACKGROUNDS[k]
  return [
    st('wiz.bgAbilities', { list: b.abilities.map((a) => st(`abilities.${a}`)).join(', ') }),
    st('wiz.bgSkills', { list: b.skills.map((x) => st(`skills.${x}`)).join(', ') }),
    st('wiz.bgFeat', { feat: st(`feats.${b.feat}`) }),
    st('wiz.bgTool', { tool: st(`tools.${b.tool}`) }),
  ]
}
const languageDef: ChoiceDef = { kind: 'languages', count: 2 }

// ── Step 3: ability scores ─────────────────────────────────────────────

function setMethod(m: Method) {
  d.method = m
  d.assign = Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>
  d.pool = m === 'random' ? [] : [...STANDARD_ARRAY]
}
const usedIndexes = computed(() => new Set(Object.values(d.assign).filter((v): v is number => v != null)))
const poolOptions = (a: Ability) => d.pool.map((v, i) => ({ value: i, label: String(v), disable: usedIndexes.value.has(i) && d.assign[a] !== i }))
/** Standard Array by Class (or the rolled scores in that order). */
function suggest() {
  if (!d.classKey) return
  const target = ARRAY_BY_CLASS[d.classKey]
  const order = [...d.pool.keys()].sort((i, j) => d.pool[j]! - d.pool[i]!)
  const ranks = ABILITIES.map((a, i) => ({ a, v: target[i]! })).sort((x, y) => y.v - x.v)
  const next: Record<string, number> = {}
  ranks.forEach((r, n) => { next[r.a] = order[n]! })
  d.assign = next as Record<Ability, number | null>
}
const pointsSpent = computed(() => ABILITIES.reduce((sum, a) => sum + (POINT_COST[d.points[a]] ?? 0), 0))
function stepPoint(a: Ability, delta: number) {
  const v = d.points[a] + delta
  if (v < 8 || v > 15) return
  const cost = pointsSpent.value - (POINT_COST[d.points[a]] ?? 0) + (POINT_COST[v] ?? 0)
  if (cost > POINT_BUDGET) return
  d.points[a] = v
}
/** Random Generation: 4d6 keep the highest three, six times (rolled in the chat when in a game). */
async function rollScores() {
  busy.value = true
  const scores: number[] = []
  for (let i = 0; i < 6; i++) {
    if (props.canRoll) {
      const msg = await props.send('4d6kh3', `${st('wiz.method.random')} ${i + 1}/6`)
      scores.push(msg?.diceTotal ?? localRoll())
    } else scores.push(localRoll())
  }
  d.pool = scores
  d.assign = Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>
  busy.value = false
}
function localRoll(): number {
  const dice = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => (n % 6) + 1).sort((a, b) => b - a)
  return dice[0]! + dice[1]! + dice[2]!
}
const baseScores = computed((): Record<Ability, number | null> => Object.fromEntries(ABILITIES.map((a) => [a,
  d.method === 'pointBuy' ? d.points[a] : d.assign[a] != null ? d.pool[d.assign[a]]! : null])) as Record<Ability, number | null>)
const bgAbilities = computed(() => (d.backgroundKey ? [...BACKGROUNDS[d.backgroundKey].abilities] : []))
/** +2 / +1 or +1 to the three abilities of the background, none above 20. */
const bonusOf = (a: Ability) => {
  if (!bgAbilities.value.includes(a)) return 0
  if (d.bonusMode === 'three') return 1
  return d.plus2 === a ? 2 : d.plus1 === a ? 1 : 0
}
const finalScores = computed(() => Object.fromEntries(ABILITIES.map((a) => [a, Math.min(20, (baseScores.value[a] ?? 0) + bonusOf(a))])) as Record<Ability, number>)
function setPlus(which: 'plus2' | 'plus1', a: Ability) {
  d[which] = a
  if (which === 'plus2' && d.plus1 === a) d.plus1 = null
  if (which === 'plus1' && d.plus2 === a) d.plus2 = null
}

// ── Step 4: skills and choices ─────────────────────────────────────────

const classSkillDef = computed((): ChoiceDef | null => {
  if (!d.classKey) return null
  const c = CLASSES[d.classKey].skillChoices
  return { kind: 'skills', count: c.count, ...(c.from ? { from: c.from } : {}) }
})
const bgSkills = computed((): Skill[] => (d.backgroundKey ? [...BACKGROUNDS[d.backgroundKey].skills] : []))
const level1Choices = computed(() => (d.classKey ? featureChoices(d.classKey, 1).filter((c) => c.def.kind !== 'style') : []))
const hasStyle = computed(() => !!d.classKey && featureChoices(d.classKey, 1).some((c) => c.def.kind === 'style'))
const speciesChoiceList = computed(() => (d.speciesKey ? speciesChoices(d.speciesKey) : []))
/** Skills proficient so far (background, class, species), for the next choices. */
const proficientNow = computed((): Skill[] => [...new Set([...bgSkills.value, ...(d.classSkills as Skill[]), ...speciesChoiceList.value.flatMap((c) => (d.choices[c.key] ?? []) as Skill[])])])
/** Proficient without counting this choice's own picks (so they stay toggleable). */
const proficientExcept = (key: string): Skill[] => [...new Set([
  ...bgSkills.value, ...(key === 'class.skills' ? [] : d.classSkills as Skill[]),
  ...speciesChoiceList.value.filter((c) => c.key !== key).flatMap((c) => (d.choices[c.key] ?? []) as Skill[]),
])]
const originFeats = computed(() => (Object.keys(FEATS) as FeatKey[]).filter((k) => FEATS[k].cat === 'origin'))
const setChoice = (key: string, v: string[]) => { d.choices = { ...d.choices, [key]: v } }

// ── Step 5: equipment ──────────────────────────────────────────────────

const classOptions = computed(() => (d.classKey ? CLASS_EQUIPMENT[d.classKey] : []))
const bgOptions = computed(() => (d.backgroundKey ? BACKGROUND_EQUIPMENT[d.backgroundKey] : []))
function gearLabel(g: Gear): string {
  if ('w' in g) {
    const name = st(`weapons.${g.w}`)
    const label = g.focus ? st(`gear.focus.${g.focus}`, { weapon: name }) : name
    return g.n && g.n > 1 ? `${g.n} × ${label}` : label
  }
  if ('a' in g) return st(`armors.${g.a}`)
  if ('shield' in g) return st('shieldName')
  if ('g' in g) return g.n && g.n > 1 ? `${g.n} × ${st(`gear.${g.g}`)}` : st(`gear.${g.g}`)
  return st('wiz.gold', { n: g.gp })
}
const letters = ['A', 'B', 'C']
const chosenGear = computed((): Gear[] => [...(classOptions.value[d.classEquip] ?? []), ...(bgOptions.value[d.bgEquip] ?? [])])

// ── Step 6: summary and creation ───────────────────────────────────────

const allChoices = computed(() => {
  const c: Record<string, string[]> = { ...d.choices, languages: [...d.languages] }
  if (d.classKey) c['class.skills'] = [...d.classSkills]
  return c
})
/** The skills map sent: every skill, 0 / 1 / 2 (the server merges key by key). */
const skillsMap = computed(() => {
  const m: Record<string, number> = Object.fromEntries(SKILL_KEYS.map((k) => [k, 0]))
  for (const k of proficientNow.value) m[k] = 1
  for (const c of level1Choices.value) if (c.def.kind === 'expertise') for (const k of d.choices[c.key] ?? []) m[k] = 2
  return m
})
const feats = computed((): Srd5eFeat[] => {
  const list: Srd5eFeat[] = []
  if (d.versatile) list.push({ id: crypto.randomUUID(), key: d.versatile, source: 'species', level: 1, abilities: [] })
  for (const k of d.style) if ((FEATS as Record<string, unknown>)[k]) list.push({ id: crypto.randomUUID(), key: k as FeatKey, source: 'class', level: 1, abilities: [] })
  return list
})
const weapons = computed((): Srd5eWeapon[] => {
  const by = new Map<WeaponKey, number>()
  for (const g of chosenGear.value) if ('w' in g) by.set(g.w, (by.get(g.w) ?? 0) + (g.n ?? 1))
  return [...by].map(([key, qty]) => ({ id: crypto.randomUUID(), key, magic: 0, qty }))
})
const armorKey = computed((): ArmorKey | null => { const a = chosenGear.value.find((g): g is { a: ArmorKey } => 'a' in g); return a ? a.a : null })
const shield = computed(() => chosenGear.value.some((g) => 'shield' in g))
const gold = computed(() => chosenGear.value.reduce((sum, g) => sum + ('gp' in g ? g.gp : 0), 0))
const items = computed(() => {
  const by = new Map<string, number>()
  for (const g of chosenGear.value) if ('g' in g) by.set(g.g, (by.get(g.g) ?? 0) + (g.n ?? 1))
  return [...by].map(([key, n]) => ({ key, n }))
})
const preview = computed(() => {
  if (!d.classKey || !d.speciesKey || !d.backgroundKey) return null
  const p = { classKey: d.classKey, level: 1, subclass: true, abilities: finalScores.value, backgroundKey: d.backgroundKey, feats: feats.value }
  return {
    hp: pvMaxOf({ ...p, speciesKey: d.speciesKey, hpMethod: 'fixed', hpRolls: [], hpMaxBonus: 0 }),
    ac: computeAc({ ...p, armorKey: armorKey.value, shield: shield.value, acMode: 'unarmored', acManual: 10, acBonus: 0 }),
    init: modOf(finalScores.value.dex) + ([BACKGROUND_FEAT[d.backgroundKey], ...feats.value.map((f) => f.key)].includes('alert') ? 2 : 0),
  }
})

/** What is still missing at a step (empty = ready). */
function missing(at: Step): string[] {
  const m: string[] = []
  if (at === 'class' && !d.classKey) m.push(st('class'))
  if (at === 'origin') {
    if (!d.backgroundKey) m.push(st('background'))
    if (!d.speciesKey) m.push(st('wiz.species'))
    if (d.speciesKey && speciesOptions.value.length && !d.speciesOption) m.push(st(`speciesOpt.${d.speciesKey}.label`))
    if (d.languages.length < 2) m.push(st('wiz.languages'))
  }
  if (at === 'abilities') {
    if (ABILITIES.some((a) => baseScores.value[a] == null)) m.push(st('wiz.final'))
    if (d.bonusMode === 'two' && (!d.plus2 || !d.plus1)) m.push(st('wiz.adjust'))
  }
  if (at === 'choices') {
    if (classSkillDef.value && d.classSkills.length < (classSkillDef.value as { count: number }).count) m.push(st('wiz.classSkills', { n: (classSkillDef.value as { count: number }).count }))
    for (const c of [...level1Choices.value, ...speciesChoiceList.value]) {
      const need = c.def.kind === 'style' ? 1 : c.def.count
      if ((d.choices[c.key] ?? []).length < need) m.push(nameOf(c.key.split('@')[0]!) || c.key)
    }
    if (hasStyle.value && !d.style.length) m.push(nameOf(`${d.classKey}.fightingStyle`))
    if (d.speciesKey === 'human' && !d.versatile) m.push(nameOf('trait.human.versatile'))
  }
  return m
}
const canNext = computed(() => missing(step.value).length === 0)
const allMissing = computed(() => STEPS.flatMap((x) => missing(x)))
const go = (delta: number) => { step.value = STEPS[Math.max(0, Math.min(STEPS.length - 1, stepIndex.value + delta))]! }

async function create() {
  if (allMissing.value.length || !d.classKey || !d.speciesKey || !d.backgroundKey) return
  busy.value = true
  try {
    await props.patch({
      classKey: d.classKey, level: 1, xp: 0, speciesKey: d.speciesKey, backgroundKey: d.backgroundKey, subclass: true,
      speciesOption: d.speciesOption, size: d.size, abilities: { ...finalScores.value }, skills: skillsMap.value, saveProfs: [],
      feats: feats.value, choices: allChoices.value, featureUses: {}, raging: false, created: true,
      hpMethod: 'fixed', hpRolls: [], hpMaxBonus: 0, pvCurrent: 999, hpTemp: 0, hitDiceSpent: 0, deathSuccesses: 0, deathFailures: 0,
      exhaustion: 0, inspiration: false, acMode: 'unarmored', acBonus: 0, armorKey: armorKey.value, shield: shield.value,
      weapons: weapons.value, masteries: [], spellSlotsUsed: Array(9).fill(0), pactSlotsUsed: 0,
      currency: { cp: 0, sp: 0, ep: 0, gp: gold.value, pp: 0 },
    })
    await addItems()
    notify.doneNotify(st('wiz.created'))
    close()
  } finally { busy.value = false }
}
/** The rest of the equipment goes to the character's inventory (its own, or the token's when tokens have their own). */
async function addItems() {
  if (!items.value.length) return
  const id = String(props.characterId)
  const character = characters.currentCharacters.find((c) => c.id === id)
  const ref = { characterId: id, tokenId: props.tokenId && character?.tokensShareInventory === false ? props.tokenId : null }
  try {
    for (const it of items.value) await inventory.addItem(ref, { name: st(`gear.${it.key}`), quantity: it.n }, { silent: true })
  } catch (e) {
    notify.errorNotify(st('wiz.inventoryFailed', { reason: apiErrorMessage(e) }))
  }
}
const featName = (k: FeatKey) => nameOf(`feat.${k}`) || k
const abilityName = (a: Ability) => st(`abilities.${a}`)
const summaryChoices = computed(() => {
  const out: string[] = []
  for (const c of level1Choices.value) {
    const v = d.choices[c.key] ?? []
    if (!v.length) continue
    const names = v.map((o) => (c.def.kind === 'expertise' || c.def.kind === 'skills' ? st(`skills.${o}`)
      : c.def.kind === 'languages' ? st(`languageNames.${o}`)
      : c.def.kind === 'pick' && c.def.group === 'invocation' ? nameOf(`invocation.${o}`)
      : c.def.kind === 'pick' ? st(`opt.${c.def.group}.${o}`) : o))
    out.push(`${nameOf(c.key.split('@')[0]!)} : ${names.join(', ')}`)
  }
  for (const k of d.style) out.push(`${nameOf(`${d.classKey}.fightingStyle`)} : ${featName(k as FeatKey)}`)
  return out
})
</script>

<template>
  <q-dialog :model-value="modelValue" persistent @update:model-value="emit('update:modelValue', $event)">
    <div class="seuil-dialog seuil-dialog--wide p5w" role="dialog" aria-labelledby="p5w-title">
      <SeuilDialogHead :title="st('wiz.title')" :subtitle="`${st('wiz.stepOf', { n: stepIndex + 1, total: STEPS.length })} — ${st(`wiz.steps.${step}`)}`" icon="mdi-feather" title-id="p5w-title" @close="close" />
      <nav class="p5w-steps" :aria-label="st('wiz.title')">
        <button v-for="(x, i) in STEPS" :key="x" type="button" :class="{ on: x === step, done: i < stepIndex }" :disabled="i > stepIndex && STEPS.slice(0, i).some((y) => missing(y).length)" @click="step = x">
          <b>{{ i + 1 }}</b>{{ st(`wiz.steps.${x}`) }}
        </button>
      </nav>

      <div class="seuil-dialog-body p5w-body">
        <!-- 1. Class -->
        <template v-if="step === 'class'">
          <p v-if="filled" class="p5w-warn"><q-icon name="mdi-alert-outline" />{{ st('wiz.replaceWarn') }}</p>
          <div class="p5w-grid">
            <button v-for="k in CLASS_KEYS" :key="k" type="button" class="p5w-card" :class="{ on: d.classKey === k }" :aria-pressed="d.classKey === k" @click="pickClass(k)">
              <span class="p5w-card-head"><q-icon :name="CLASS_ICONS[k]" /><b>{{ st(`classes.${k}`) }}</b></span>
              <small class="p5w-primary">{{ st('wiz.primary') }} : {{ st(`wiz.primaryOf.${k}`) }}</small>
              <small v-for="line in classInfo(k)" :key="line">{{ line }}</small>
            </button>
          </div>
        </template>

        <!-- 2. Origin -->
        <template v-else-if="step === 'origin'">
          <h3 class="p5w-h">{{ st('background') }}</h3>
          <div class="p5w-grid p5w-grid--4">
            <button v-for="k in BACKGROUND_KEYS" :key="k" type="button" class="p5w-card" :class="{ on: d.backgroundKey === k }" :aria-pressed="d.backgroundKey === k" @click="d.backgroundKey = k; d.plus2 = null; d.plus1 = null">
              <span class="p5w-card-head"><b>{{ st(`backgrounds.${k}`) }}</b></span>
              <small v-for="line in bgInfo(k)" :key="line">{{ line }}</small>
            </button>
          </div>
          <h3 class="p5w-h">{{ st('wiz.species') }}</h3>
          <div class="p5w-grid">
            <button v-for="k in SPECIES_KEYS" :key="k" type="button" class="p5w-card" :class="{ on: d.speciesKey === k }" :aria-pressed="d.speciesKey === k" @click="pickSpecies(k)">
              <span class="p5w-card-head"><b>{{ st(`species.${k}`) }}</b></span>
              <small>{{ speciesInfo(k) }}</small>
              <small class="p5w-traits">{{ traitsOf(k) }}</small>
            </button>
          </div>
          <div v-if="d.speciesKey && speciesOptions.length" class="p5w-sub">
            <h4>{{ st(`speciesOpt.${d.speciesKey}.label`) }}</h4>
            <div class="p5w-chips">
              <button v-for="o in speciesOptions" :key="o" type="button" class="p5w-chip" :class="{ on: d.speciesOption === o }" :aria-pressed="d.speciesOption === o" @click="d.speciesOption = o">
                {{ st(`speciesOpt.${d.speciesKey}.${o}`) }}
              </button>
            </div>
            <p v-if="d.speciesOption && optionInfo(d.speciesOption)" class="p5w-info">{{ optionInfo(d.speciesOption) }}</p>
          </div>
          <div v-if="d.speciesKey && SPECIES[d.speciesKey].sizes.length > 1" class="p5w-sub">
            <h4>{{ st('sizeLabelPick') }}</h4>
            <q-btn-toggle v-model="d.size" no-caps unelevated toggle-color="primary" :options="SPECIES[d.speciesKey].sizes.map((z) => ({ value: z, label: st(`sizeNames.${z}`) }))" />
          </div>
          <h3 class="p5w-h">{{ st('wiz.languages') }}</h3>
          <p class="p5w-info">{{ st('wiz.languagesHint') }}</p>
          <Srd5eChoice v-model="d.languages" feature-key="languages" :def="languageDef" languages="standard" :title="st('wiz.languages')" />
        </template>

        <!-- 3. Ability scores -->
        <template v-else-if="step === 'abilities'">
          <q-btn-toggle :model-value="d.method" no-caps unelevated toggle-color="primary" class="p5w-method"
            :options="(['standard', 'pointBuy', 'random'] as const).map((m) => ({ value: m, label: st(`wiz.method.${m}`) }))" @update:model-value="setMethod($event)" />
          <p class="p5w-info">{{ st(`wiz.methodHint.${d.method}`) }}</p>
          <div class="p5w-row">
            <q-btn v-if="d.method === 'random'" unelevated no-caps class="seuil-dialog-ok" icon="mdi-dice-multiple" :loading="busy" :label="d.pool.length ? st('wiz.rollAgain') : st('wiz.rollAll')" @click="rollScores" />
            <q-btn v-if="d.method !== 'pointBuy' && d.pool.length" flat no-caps icon="mdi-auto-fix" :label="st('wiz.suggested')" @click="suggest" />
            <b v-if="d.method === 'pointBuy'" class="p5w-points">{{ st('wiz.pointsLeft', { n: POINT_BUDGET - pointsSpent }) }}</b>
          </div>
          <table class="p5w-scores">
            <thead><tr><th /><th>{{ st('score') }}</th><th>{{ st('wiz.adjust') }}</th><th>{{ st('wiz.final') }}</th></tr></thead>
            <tbody>
              <tr v-for="a in ABILITIES" :key="a">
                <th>{{ abilityName(a) }}</th>
                <td>
                  <template v-if="d.method === 'pointBuy'">
                    <q-btn flat round dense size="sm" icon="remove" :aria-label="`${abilityName(a)} −1`" :disable="d.points[a] <= 8" @click="stepPoint(a, -1)" />
                    <b class="p5w-num">{{ d.points[a] }}</b>
                    <q-btn flat round dense size="sm" icon="add" :aria-label="`${abilityName(a)} +1`" :disable="d.points[a] >= 15" @click="stepPoint(a, 1)" />
                  </template>
                  <q-select v-else v-model="d.assign[a]" :options="poolOptions(a)" emit-value map-options option-disable="disable" dense outlined dark clearable :disable="!d.pool.length" class="p5w-pick" />
                </td>
                <td>
                  <template v-if="bgAbilities.includes(a)">
                    <template v-if="d.bonusMode === 'two'">
                      <button type="button" class="p5w-chip p5w-plus" :class="{ on: d.plus2 === a }" :aria-pressed="d.plus2 === a" @click="setPlus('plus2', a)">+2</button>
                      <button type="button" class="p5w-chip p5w-plus" :class="{ on: d.plus1 === a }" :aria-pressed="d.plus1 === a" @click="setPlus('plus1', a)">+1</button>
                    </template>
                    <b v-else>+1</b>
                  </template>
                </td>
                <td><b class="p5w-num">{{ baseScores[a] == null ? st('wiz.unassigned') : finalScores[a] }}</b><small v-if="baseScores[a] != null"> ({{ signed(modOf(finalScores[a])) }})</small></td>
              </tr>
            </tbody>
          </table>
          <q-btn-toggle v-model="d.bonusMode" no-caps unelevated dense toggle-color="primary" :options="[{ value: 'two', label: st('wiz.adjustMode.two') }, { value: 'three', label: st('wiz.adjustMode.three') }]" />
          <p class="p5w-info">{{ st('wiz.max20') }}</p>
        </template>

        <!-- 4. Skills and level 1 choices -->
        <template v-else-if="step === 'choices'">
          <p class="p5w-info">{{ st('wiz.bgSkillsFixed', { list: bgSkills.map((k) => st(`skills.${k}`)).join(', ') }) }}</p>
          <Srd5eChoice v-if="classSkillDef" v-model="d.classSkills" feature-key="class.skills" :def="classSkillDef" :proficient="proficientExcept('class.skills')"
            :title="st('wiz.classSkills', { n: (classSkillDef as { count: number }).count })" />
          <Srd5eChoice v-for="c in speciesChoiceList" :key="c.key" :model-value="d.choices[c.key] ?? []" :feature-key="c.key" :def="c.def" :proficient="proficientExcept(c.key)" @update:model-value="setChoice(c.key, $event)" />
          <Srd5eChoice v-for="c in level1Choices" :key="c.key" :model-value="d.choices[c.key] ?? []" :feature-key="c.key" :def="c.def"
            :proficient="proficientNow" :taken="[...d.languages, 'common', 'thievesCant']" :level="1" @update:model-value="setChoice(c.key, $event)" />
          <Srd5eChoice v-if="hasStyle" v-model="d.style" :feature-key="`${d.classKey}.fightingStyle`" :def="{ kind: 'style' }" />
          <fieldset v-if="d.speciesKey === 'human'" class="p5w-feat">
            <legend>{{ nameOf('trait.human.versatile') }}</legend>
            <div class="p5w-chips">
              <button v-for="k in originFeats" :key="k" type="button" class="p5w-chip" :class="{ on: d.versatile === k }" :aria-pressed="d.versatile === k"
                :disabled="k === BACKGROUND_FEAT[d.backgroundKey ?? 'soldier'] && !(FEATS[k] as FeatData).repeatable" @click="d.versatile = k">{{ featName(k) }}</button>
            </div>
            <p v-if="d.versatile && textOf(`feat.${d.versatile}`)" class="p5w-info">{{ textOf(`feat.${d.versatile}`)!.t.join(' ').replace(/\*\*/g, '') }}</p>
          </fieldset>
        </template>

        <!-- 5. Equipment -->
        <template v-else-if="step === 'equipment'">
          <p class="p5w-info">{{ st('wiz.equipNote') }}</p>
          <h3 class="p5w-h">{{ st('wiz.equipClass') }} · {{ d.classKey ? st(`classes.${d.classKey}`) : '' }}</h3>
          <div class="p5w-grid p5w-grid--3">
            <button v-for="(opt, i) in classOptions" :key="i" type="button" class="p5w-card" :class="{ on: d.classEquip === i }" :aria-pressed="d.classEquip === i" @click="d.classEquip = i">
              <span class="p5w-card-head"><b>{{ st('wiz.option', { x: letters[i] }) }}</b></span>
              <small v-for="(g, j) in opt" :key="j">{{ gearLabel(g) }}</small>
            </button>
          </div>
          <h3 class="p5w-h">{{ st('wiz.equipBg') }} · {{ d.backgroundKey ? st(`backgrounds.${d.backgroundKey}`) : '' }}</h3>
          <div class="p5w-grid p5w-grid--3">
            <button v-for="(opt, i) in bgOptions" :key="i" type="button" class="p5w-card" :class="{ on: d.bgEquip === i }" :aria-pressed="d.bgEquip === i" @click="d.bgEquip = i">
              <span class="p5w-card-head"><b>{{ st('wiz.option', { x: letters[i] }) }}</b></span>
              <small v-for="(g, j) in opt" :key="j">{{ gearLabel(g) }}</small>
            </button>
          </div>
        </template>

        <!-- 6. Summary -->
        <template v-else>
          <div v-if="preview" class="p5w-sum-top">
            <span><b class="p5w-num">{{ preview.hp }}</b>{{ st('wiz.summaryHp') }}</span>
            <span><b class="p5w-num">{{ preview.ac }}</b>{{ st('wiz.summaryAc') }}</span>
            <span><b class="p5w-num">{{ signed(preview.init) }}</b>{{ st('wiz.summaryInit') }}</span>
          </div>
          <dl class="p5w-sum">
            <dt>{{ st('class') }}</dt><dd>{{ d.classKey ? st(`classes.${d.classKey}`) : '—' }} · {{ st('levelShort', { n: 1 }) }}</dd>
            <dt>{{ st('wiz.species') }}</dt><dd>{{ d.speciesKey ? st(`species.${d.speciesKey}`) : '—' }}<template v-if="d.speciesKey && d.speciesOption"> · {{ st(`speciesOpt.${d.speciesKey}.${d.speciesOption}`) }}</template></dd>
            <dt>{{ st('background') }}</dt><dd>{{ d.backgroundKey ? st(`backgrounds.${d.backgroundKey}`) : '—' }}</dd>
            <dt>{{ st('wiz.final') }}</dt><dd>{{ ABILITIES.map((a) => `${st(`abbr.${a}`)} ${finalScores[a]}`).join(' · ') }}</dd>
            <dt>{{ st('wiz.summarySkills') }}</dt><dd>{{ proficientNow.map((k) => st(`skills.${k}`)).join(', ') }}</dd>
            <dt>{{ st('wiz.languages') }}</dt><dd>{{ ['common', ...d.languages].map((k) => st(`languageNames.${k}`)).join(', ') }}</dd>
            <dt>{{ st('wiz.summaryFeats') }}</dt><dd>{{ [d.backgroundKey ? featName(BACKGROUND_FEAT[d.backgroundKey]) : '', ...feats.map((f) => featName(f.key))].filter(Boolean).join(', ') }}</dd>
            <template v-if="summaryChoices.length"><dt>{{ st('wiz.summaryChoices') }}</dt><dd><span v-for="c in summaryChoices" :key="c" class="p5w-line">{{ c }}</span></dd></template>
            <dt>{{ st('wiz.summaryEquip') }}</dt><dd>{{ chosenGear.map(gearLabel).join(', ') }}</dd>
          </dl>
          <p v-if="CLASSES[d.classKey ?? 'wizard'].masteries" class="p5w-info">{{ st('wiz.masteryNote') }}</p>
          <p v-if="allMissing.length" class="p5w-warn"><q-icon name="mdi-alert-outline" />{{ st('wiz.missing', { list: allMissing.join(', ') }) }}</p>
        </template>
      </div>

      <div class="seuil-dialog-foot">
        <span v-if="!canNext && step !== 'summary'" class="p5w-need">{{ st('wiz.missing', { list: missing(step).join(', ') }) }}</span>
        <q-btn v-if="stepIndex > 0" flat no-caps class="seuil-dialog-cancel" :label="st('wiz.back')" @click="go(-1)" />
        <q-btn v-if="step !== 'summary'" unelevated no-caps class="seuil-dialog-ok" :disable="!canNext" :label="st('wiz.next')" @click="go(1)" />
        <q-btn v-else unelevated no-caps class="seuil-dialog-ok p5w-create" :disable="allMissing.length > 0" :loading="busy" :label="st('wiz.create')" @click="create" />
      </div>
    </div>
  </q-dialog>
</template>

<style scoped>
.p5w { width: min(980px, 96vw); max-width: 96vw; }
.p5w-steps { display: flex; gap: 4px; padding: 0 18px 8px; overflow-x: auto; }
.p5w-steps button { flex: 1; min-width: max-content; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--sd-line, rgba(255, 255, 255, 0.12)); background: transparent; color: var(--sd-ink-muted, #aeb9d3); border-radius: 999px; padding: 4px 10px; font-size: 0.78rem; cursor: pointer; }
.p5w-steps button b { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; border: 1px solid currentColor; font-size: 0.68rem; }
.p5w-steps button.on { color: var(--sd-gold, #d8a93b); border-color: var(--sd-gold, #d8a93b); }
.p5w-steps button.done { color: var(--sd-ink, #e8ecf5); }
.p5w-steps button:disabled { opacity: 0.4; cursor: default; }
.p5w-body { max-height: min(68vh, 720px); }
.p5w-h { font: 400 1.05rem var(--sd-display, 'New Rocker', serif); margin: 14px 0 8px; color: var(--sd-gold, #d8a93b); }
.p5w-sub h4 { margin: 10px 0 6px; font-size: 0.85rem; }
.p5w-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.p5w-grid--4 { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); }
.p5w-grid--3 { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
.p5w-card { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; border: 1px solid var(--sd-line, rgba(255, 255, 255, 0.12)); background: rgba(255, 255, 255, 0.03); color: var(--sd-ink, #e8ecf5); border-radius: 12px; padding: 10px 12px; cursor: pointer; }
.p5w-card:hover { border-color: var(--sd-gold-line, rgba(216, 169, 59, 0.5)); }
.p5w-card.on { border-color: var(--sd-gold, #d8a93b); box-shadow: 0 0 0 1px var(--sd-gold, #d8a93b) inset; background: rgba(216, 169, 59, 0.08); }
.p5w-card-head { display: inline-flex; align-items: center; gap: 6px; font-size: 0.95rem; margin-bottom: 2px; }
.p5w-card-head .q-icon { color: var(--sd-gold, #d8a93b); font-size: 20px; }
.p5w-card small { font-size: 0.72rem; color: var(--sd-ink-muted, #aeb9d3); line-height: 1.3; }
.p5w-card .p5w-primary { color: var(--sd-ink, #e8ecf5); }
.p5w-traits { font-style: italic; }
.p5w-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.p5w-chip { border: 1px solid rgba(216, 169, 59, 0.4); background: transparent; color: inherit; border-radius: 999px; padding: 4px 12px; font-size: 0.8rem; cursor: pointer; }
.p5w-chip.on { background: var(--sd-gold, #d8a93b); color: #1d1206; border-color: transparent; }
.p5w-chip:disabled { opacity: 0.4; cursor: default; }
.p5w-plus { padding: 3px 10px; margin-right: 4px; font-weight: 700; }
.p5w-info { font-size: 0.78rem; color: var(--sd-ink-muted, #aeb9d3); margin: 6px 0; }
.p5w-warn { display: flex; gap: 6px; align-items: flex-start; font-size: 0.8rem; color: #f2b36b; margin: 0 0 10px; }
.p5w-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 6px 0; }
.p5w-method { margin-bottom: 2px; }
.p5w-points { color: var(--sd-gold, #d8a93b); }
.p5w-scores { border-collapse: collapse; margin: 8px 0; width: 100%; max-width: 560px; }
.p5w-scores th, .p5w-scores td { padding: 4px 8px; text-align: left; border-bottom: 1px solid var(--sd-line-soft, rgba(255, 255, 255, 0.06)); font-size: 0.85rem; }
.p5w-scores thead th { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--sd-ink-muted, #aeb9d3); }
.p5w-pick { width: 110px; }
.p5w-num { font: 400 1.1rem Gloock, Georgia, serif; }
.p5w-feat { border: 1px solid rgba(216, 169, 59, 0.35); border-radius: 10px; padding: 8px 10px; }
.p5w-feat legend { padding: 0 6px; font-weight: 600; }
.p5w-sum-top { display: flex; gap: 12px; margin-bottom: 10px; }
.p5w-sum-top span { display: flex; flex-direction: column; align-items: center; min-width: 90px; padding: 8px; border: 1px solid var(--sd-gold-line, rgba(216, 169, 59, 0.5)); border-radius: 12px; font-size: 0.7rem; color: var(--sd-ink-muted, #aeb9d3); }
.p5w-sum-top b { font-size: 1.6rem; color: var(--sd-ink, #e8ecf5); }
.p5w-sum { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; margin: 0; font-size: 0.84rem; }
.p5w-sum dt { color: var(--sd-ink-muted, #aeb9d3); }
.p5w-sum dd { margin: 0; }
.p5w-line { display: block; }
.p5w-need { margin-right: auto; font-size: 0.74rem; color: var(--sd-ink-muted, #aeb9d3); }
</style>
