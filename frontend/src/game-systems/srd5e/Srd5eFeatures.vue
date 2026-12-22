<script setup lang="ts">
// Features tab of the 5E sheet: class and subclass features reached, species traits, feats — official
// texts (FR / EN), use counters, choices made, and the features that act (Rage, Second Wind, Sneak Attack…).
import { computed, reactive } from 'vue'
import { useSystemI18n } from '../core/useSystemI18n'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { BACKGROUNDS, CLASSES, SKILLS, type Ability } from './data'
import {
  BACKGROUND_FEAT, BARDIC_DIE, BREATH_DICE, CARD_PICKS, CLASS_TOOLS, DRAGON_DAMAGE, FEATS, MARTIAL_ARTS_DIE, RAGE_DAMAGE, SPECIES_OPTIONS,
  USES, sneakDice, type FeatKey,
} from './progression'
import {
  abilityMod, armorOf, armorTraining, choiceOf, featuresOf, martialTraining, signed, usesOf,
} from './rules'
import { useSrdTexts, type SrdText } from './texts'
import type { Srd5eSheet } from './types'

const props = defineProps<{
  sheet: Srd5eSheet
  canEdit: boolean
  canRoll: boolean
  patch: (fields: Partial<Record<keyof Srd5eSheet, unknown>>) => Promise<void>
  send: (formula: string, label: string) => Promise<ChatMessageDto | null>
}>()

const { st } = useSystemI18n('srd5e')
const { ready, nameOf, textOf } = useSrdTexts()
const s = computed(() => props.sheet)
const open = reactive<Record<string, boolean>>({})

// ── What is listed ─────────────────────────────────────────────────────

/** Class features reached; "Subclass" entries become the subclass's heading. */
const classFeatures = computed(() => featuresOf(s.value).filter((f) => !f.sub && !f.key.endsWith('.subclass')))
const subFeatures = computed(() => featuresOf(s.value).filter((f) => f.sub))
const levelOf = (key: string) => featuresOf(s.value).find((f) => f.key === key)?.level ?? 1

/** Species traits (key = "trait.<species>.<trait>"), in the order of the texts. */
const speciesTraits = computed(() => {
  if (!ready.value) return []
  const prefix = `trait.${s.value.speciesKey}.`
  return (TRAIT_ORDER[s.value.speciesKey] ?? []).map((t) => prefix + t)
})
const TRAIT_ORDER: Record<string, string[]> = {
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

/** Feats: the background's first, then those taken (by level). */
const feats = computed(() => [
  { id: 'bg', key: BACKGROUND_FEAT[s.value.backgroundKey], origin: st('ft.fromBackground'), abilities: [] as Ability[] },
  ...[...s.value.feats].sort((a, b) => a.level - b.level).map((f) => ({
    id: f.id, key: f.key, abilities: f.abilities,
    origin: f.source === 'species' ? st('ft.fromSpecies') : f.source === 'class' ? st('ft.fromClass') : st('ft.fromLevel', { n: f.level }),
  })),
])
const featText = (k: FeatKey) => `feat.${k}`
const featCat = (k: FeatKey) => st(`featCat.${FEATS[k].cat}`)

// ── Choices shown on a feature ─────────────────────────────────────────

/** Names of the options picked for a feature (skills, Metamagic, Invocations, orders…). */
function chosenNames(key: string): string[] {
  const list = key === 'fighter.fightingStyle' || key === 'paladin.fightingStyle' || key === 'ranger.fightingStyle' || key === 'fighter.additionalFightingStyle'
    ? styleOf(key) : choiceOf(s.value, key)
  return list.map((o) => optionName(key, o))
}
/** Fighting Style feats are stored as feats (source class, the level of the feature). */
function styleOf(key: string): string[] {
  const level = levelOf(key)
  const fromFeats = s.value.feats.filter((f) => f.source === 'class' && f.level === level).map((f) => f.key as string)
  return [...fromFeats, ...choiceOf(s.value, key)]
}
function optionName(key: string, option: string): string {
  if ((SKILLS as Record<string, string>)[option]) return st(`skills.${option}`)
  if (key.startsWith('sorcerer.metamagic')) return nameOf(`metamagic.${option}`) || option
  if (key.startsWith('warlock.eldritchInvocations')) return nameOf(`invocation.${option}`) || option
  if (key.endsWith('ightingStyle') || key.endsWith('FightingStyle')) return option === 'blessedWarrior' || option === 'druidicWarrior' ? st(`opt.style.${option}`) : nameOf(`feat.${option}`) || option
  if (key === 'ranger.deftExplorer.languages' || key === 'rogue.thievesCant') return st(`languageNames.${option}`)
  const group = GROUP_OF[key.split('@')[0]!]
  return group ? st(`opt.${group}.${option}`) : option
}
const GROUP_OF: Record<string, string> = {
  'cleric.divineOrder': 'divineOrder', 'druid.primalOrder': 'primalOrder', 'cleric.blessedStrikes': 'blessedStrikes', 'druid.elementalFury': 'elementalFury',
  'ranger.huntersPrey': 'huntersPrey', 'ranger.defensiveTactics': 'defensiveTactics', 'sorcerer.elementalAffinity': 'damage',
  'druid.circleOfTheLandSpells': 'land', 'warlock.fiendishResilience': 'damage',
}
/** Choices kept under another key than the feature's (Deft Explorer's languages). */
const extraChoiceKeys: Record<string, string[]> = { 'ranger.deftExplorer': ['ranger.deftExplorer.languages'] }
function allChosen(key: string): string[] {
  return [...chosenNames(key), ...(extraChoiceKeys[key] ?? []).flatMap((k) => chosenNames(k))]
}
function setCardPick(key: string, value: string) {
  void props.patch({ choices: { ...s.value.choices, [key]: [value] } })
}

// ── Uses ───────────────────────────────────────────────────────────────

const uses = (key: string) => usesOf(s.value, key)
const used = (key: string) => Math.min(uses(key)?.max ?? 0, s.value.featureUses[key] ?? 0)
const left = (key: string) => Math.max(0, (uses(key)?.max ?? 0) - used(key))
function setUsed(key: string, n: number) {
  const max = uses(key)?.max ?? 0
  void props.patch({ featureUses: { ...s.value.featureUses, [key]: Math.max(0, Math.min(max, n)) } })
}
/** Clicking a spent pip frees it, a free one spends it (pips fill from the left). */
const togglePip = (key: string, pip: number) => setUsed(key, pip < used(key) ? pip : pip + 1)
const poolSpend = reactive<Record<string, number | null>>({})
function spendPool(key: string) {
  const n = Math.max(0, Math.round(poolSpend[key] ?? 0))
  if (!n) return
  poolSpend[key] = null
  setUsed(key, used(key) + Math.min(n, left(key)))
}
function rechargeLabel(key: string): string {
  const u = uses(key)
  if (!u) return ''
  return [st(`recharge.${u.recharge}`), u.shortRegain ? st('ft.shortRegain') : ''].filter(Boolean).join(' · ')
}

// ── Features that act ──────────────────────────────────────────────────

const mod = (a: Ability) => abilityMod(s.value, a)
const heavy = computed(() => armorOf(s.value)?.category === 'heavy')
/** Rage: a Bonus Action, not in Heavy armor; spends a use. */
async function toggleRage() {
  if (s.value.raging) { await props.patch({ raging: false }); return }
  if (heavy.value || left('barbarian.rage') <= 0) return
  await props.patch({ raging: true, featureUses: { ...s.value.featureUses, 'barbarian.rage': used('barbarian.rage') + 1 } })
}

/** Healing features: roll, add the HP (up to the maximum), spend a use. */
async function healWith(key: string, formula: string, extra: Partial<Record<keyof Srd5eSheet, unknown>> = {}, min = 0) {
  if (left(key) <= 0) return
  const msg = await props.send(formula, st('rollX.heal', { name: nameOf(key) }))
  if (msg?.diceTotal == null) return
  const gain = Math.max(min, msg.diceTotal)
  await props.patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + gain), featureUses: { ...s.value.featureUses, [key]: used(key) + 1 }, ...extra })
}
/** Tireless: Temporary HP 1d8 + Wis (minimum 1); Temporary HP don't add up: the higher stays. */
async function tireless() {
  const key = 'ranger.tireless'
  if (left(key) <= 0) return
  const msg = await props.send(`1d8${signed(Math.max(1, mod('wis')))}`, st('rollX.temp', { name: nameOf(key) }))
  if (msg?.diceTotal == null) return
  await props.patch({ hpTemp: Math.max(s.value.hpTemp, msg.diceTotal), featureUses: { ...s.value.featureUses, [key]: used(key) + 1 } })
}
/** A die to roll for a feature (no use spent): Sneak Attack, Breath Weapon, Dark One's Own Luck, giants' boons. */
const rollDice = (formula: string, key: string) => props.send(formula, nameOf(key) || key)
async function useAndRoll(key: string, formula: string) {
  if (uses(key) && left(key) <= 0) return
  const msg = await props.send(formula, nameOf(key) || key)
  if (msg && uses(key)) setUsed(key, used(key) + 1)
}

const martialDie = computed(() => MARTIAL_ARTS_DIE(s.value.level))
const focusDc = computed(() => 8 + mod('wis') + s.value.proficiencyBonus)
const breathDc = computed(() => 8 + mod('con') + s.value.proficiencyBonus)
const dragonDamage = computed(() => (s.value.speciesOption ? DRAGON_DAMAGE[s.value.speciesOption] : null))
/** Goliath boons that roll a die. */
const GIANT_DICE: Record<string, (c: number) => string> = { fire: () => '1d10', frost: () => '1d6', storm: () => '1d8', stone: (c) => `1d12${c ? signed(c) : ''}` }

/** A one-line note under a feature: its number from the tables. */
function featureNote(key: string): string {
  switch (key) {
    case 'barbarian.rage': return st('ft.rageEffects', { n: RAGE_DAMAGE(s.value.level) })
    case 'bard.bardicInspiration': return st('ft.bardicDie', { n: BARDIC_DIE(s.value.level) })
    case 'monk.martialArts': return st('ft.martialArts', { n: martialDie.value })
    case 'monk.monksFocus': return st('ft.focusDc', { n: focusDc.value })
    case 'rogue.sneakAttack': return st('ft.sneak', { n: sneakDice(s.value.level) })
    case 'fighter.improvedCritical': case 'fighter.superiorCritical': return st('ft.critRange', { n: key.endsWith('superiorCritical') ? 18 : 19 })
    default: return ''
  }
}
function traitNote(key: string): string {
  if (key === 'trait.dragonborn.breathWeapon' && dragonDamage.value) {
    return st('ft.breath', { n: BREATH_DICE(s.value.level), type: st(`opt.damage.${dragonDamage.value}`), dc: breathDc.value })
  }
  return ''
}
/** The species option, on the trait that asks for it. */
const OPTION_TRAIT: Record<string, string> = {
  dragonborn: 'trait.dragonborn.draconicAncestry', elf: 'trait.elf.elvenLineage', gnome: 'trait.gnome.gnomishLineage',
  goliath: 'trait.goliath.giantAncestry', tiefling: 'trait.tiefling.fiendishLegacy',
}
function speciesOptionLine(key: string): string {
  if (OPTION_TRAIT[s.value.speciesKey] !== key) return ''
  const label = st(`speciesOpt.${s.value.speciesKey}.label`)
  const value = s.value.speciesOption ? st(`speciesOpt.${s.value.speciesKey}.${s.value.speciesOption}`) : st('ft.notChosen')
  return st('ft.speciesOption', { label, value })
}
const speciesChoiceKeys: Record<string, string> = { 'trait.elf.keenSenses': 'trait.elf.keenSenses', 'trait.human.skillful': 'trait.human.skillful' }

// ── Training and languages (computed from class, background, features) ─

const training = computed(() => {
  const armor = armorTraining(s.value).map((c) => st(`armorCats.${c}`))
  if (CLASSES[s.value.classKey].shields) armor.push(st('shieldsTrain'))
  const tools = [st(`tools.${BACKGROUNDS[s.value.backgroundKey].tool}`)]
  const classTool = CLASS_TOOLS[s.value.classKey]
  if (classTool) tools.unshift(st(`classTools.${classTool}`))
  return { armor: armor.length ? armor.join(', ') : '—', weapons: st(`weaponTrain.${martialTraining(s.value) ?? 'simple'}`), tools: tools.join(', ') }
})
const languagesKnown = computed(() => {
  const keys = new Set<string>(['common', ...choiceOf(s.value, 'languages'), ...choiceOf(s.value, 'ranger.deftExplorer.languages'), ...choiceOf(s.value, 'rogue.thievesCant')])
  if (s.value.classKey === 'rogue') keys.add('thievesCant')
  if (s.value.classKey === 'druid') keys.add('druidic')
  return [...keys].map((k) => st(`languageNames.${k}`)).join(', ')
})

/** Paragraph pieces: bold run-in heads apart (no HTML injected). */
function pieces(p: string): { b: boolean; t: string }[] {
  return p.split(/(\*\*.+?\*\*)/).filter(Boolean).map((t) => (t.startsWith('**') ? { b: true, t: t.slice(2, -2) } : { b: false, t }))
}
const textFor = (key: string): SrdText | null => textOf(key)
const subclassName = computed(() => nameOf(`${s.value.classKey}.subclassName`))
const hasUses = (key: string) => !!USES[key] && !!uses(key)
</script>

<template>
  <div class="sf">
    <p v-if="!ready" class="sf-faint">{{ st('ft.loading') }}</p>
    <template v-else>
      <!-- Class features -->
      <div class="sf-rule"><span>{{ st('ft.classFeatures') }} · {{ st(`classes.${s.classKey}`) }}</span></div>
      <div v-for="f in classFeatures" :key="f.key" class="sf-feat" :class="{ act: f.key === 'barbarian.rage' && s.raging }" :data-key="f.key">
        <div class="sf-head">
          <button type="button" class="sf-name" :aria-expanded="!!open[f.key]" @click="open[f.key] = !open[f.key]">
            <q-icon :name="open[f.key] ? 'expand_less' : 'expand_more'" size="16px" />{{ nameOf(f.key) }}
          </button>
          <span class="sf-lv">{{ st('ft.levelN', { n: f.level }) }}</span>
        </div>
        <p v-if="featureNote(f.key)" class="sf-note">{{ featureNote(f.key) }}</p>
        <p v-if="allChosen(f.key).length" class="sf-chosen">{{ st('ft.chosen', { list: allChosen(f.key).join(', ') }) }}</p>

        <!-- Counters -->
        <div v-if="hasUses(f.key)" class="sf-uses-row">
          <template v-if="uses(f.key)!.pool">
            <span class="sf-pool">{{ st('ft.pool', { left: left(f.key), max: uses(f.key)!.max }) }}</span>
            <template v-if="canEdit">
              <input v-model.number="poolSpend[f.key]" type="number" min="0" :max="left(f.key)" :aria-label="st('ft.poolAmount')" @keyup.enter="spendPool(f.key)">
              <button type="button" class="sf-btn" :disabled="!poolSpend[f.key]" @click="spendPool(f.key)">{{ st('ft.poolSpend') }}</button>
            </template>
          </template>
          <template v-else>
            <span class="sf-pips" :class="{ many: uses(f.key)!.max > 10 }">
              <button v-for="p in uses(f.key)!.max" :key="p" type="button" :class="{ used: p <= used(f.key) }" :disabled="!canEdit"
                :aria-label="st('useFeature', { name: nameOf(f.key) })" @click="togglePip(f.key, p - 1)" />
            </span>
            <small>{{ st('ft.left', { left: left(f.key), max: uses(f.key)!.max }) }}</small>
          </template>
          <span class="sf-badge" :class="uses(f.key)!.recharge">{{ rechargeLabel(f.key) }}</span>
        </div>

        <!-- Actions -->
        <div v-if="canEdit" class="sf-actions">
          <template v-if="f.key === 'barbarian.rage'">
            <button type="button" class="sf-btn" :class="{ on: s.raging }" :disabled="!s.raging && (heavy || left(f.key) <= 0)" :aria-pressed="s.raging" @click="toggleRage">
              <q-icon name="mdi-fire" />{{ s.raging ? st('ft.rageEnd') : st('ft.rage') }}
            </button>
            <small v-if="!s.raging && heavy" class="sf-warn">{{ st('ft.rageHeavy') }}</small>
          </template>
          <button v-if="f.key === 'fighter.secondWind'" type="button" class="sf-btn heal" :disabled="!canRoll || left(f.key) <= 0" @click="healWith(f.key, `1d10+${s.level}`)">
            <q-icon name="mdi-heart-plus" />{{ st('ft.roll', { dice: `1d10+${s.level}` }) }}
          </button>
          <button v-if="f.key === 'monk.uncannyMetabolism'" type="button" class="sf-btn heal" :disabled="!canRoll || left(f.key) <= 0"
            @click="healWith(f.key, `1d${martialDie}+${s.level}`, { featureUses: { ...s.featureUses, 'monk.monksFocus': 0, [f.key]: used(f.key) + 1 } })">
            <q-icon name="mdi-heart-plus" />{{ st('ft.roll', { dice: `1d${martialDie}+${s.level}` }) }}
          </button>
          <button v-if="f.key === 'ranger.tireless'" type="button" class="sf-btn" :disabled="!canRoll || left(f.key) <= 0" @click="tireless">
            <q-icon name="mdi-shield-plus" />{{ st('ft.roll', { dice: `1d8${signed(Math.max(1, mod('wis')))}` }) }}
          </button>
          <button v-if="f.key === 'rogue.sneakAttack'" type="button" class="sf-btn" :disabled="!canRoll" @click="rollDice(`${sneakDice(s.level)}d6`, f.key)">
            <q-icon name="mdi-dice-multiple" />{{ st('ft.roll', { dice: `${sneakDice(s.level)}d6` }) }}
          </button>
          <button v-if="f.key === 'bard.bardicInspiration'" type="button" class="sf-btn" :disabled="!canRoll" @click="rollDice(`1d${BARDIC_DIE(s.level)}`, f.key)">
            <q-icon name="mdi-music" />{{ st('ft.roll', { dice: `1d${BARDIC_DIE(s.level)}` }) }}
          </button>
          <q-select v-if="CARD_PICKS[f.key]" :model-value="choiceOf(s, f.key)[0] ?? null" :options="CARD_PICKS[f.key]!.options.map((o) => ({ value: o, label: st(`opt.${CARD_PICKS[f.key]!.group}.${o}`) }))"
            emit-value map-options dense outlined :label="st('ft.toChoose')" class="sf-pick" @update:model-value="setCardPick(f.key, $event)" />
        </div>

        <div v-if="open[f.key] && textFor(f.key)" class="sf-text">
          <p v-for="(para, i) in textFor(f.key)!.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
        </div>
      </div>

      <!-- Subclass -->
      <template v-if="s.level >= 3">
        <div class="sf-rule"><span>{{ st('ft.subclass', { name: subclassName }) }}</span></div>
        <p v-if="!s.subclass" class="sf-faint">{{ st('ft.subclassOther') }}</p>
        <div v-for="f in subFeatures" :key="f.key" class="sf-feat" :data-key="f.key">
          <div class="sf-head">
            <button type="button" class="sf-name" :aria-expanded="!!open[f.key]" @click="open[f.key] = !open[f.key]">
              <q-icon :name="open[f.key] ? 'expand_less' : 'expand_more'" size="16px" />{{ nameOf(f.key) }}
            </button>
            <span class="sf-lv">{{ st('ft.levelN', { n: f.level }) }}</span>
          </div>
          <p v-if="featureNote(f.key)" class="sf-note">{{ featureNote(f.key) }}</p>
          <p v-if="allChosen(f.key).length" class="sf-chosen">{{ st('ft.chosen', { list: allChosen(f.key).join(', ') }) }}</p>
          <div v-if="hasUses(f.key)" class="sf-uses-row">
            <span class="sf-pips"><button v-for="p in uses(f.key)!.max" :key="p" type="button" :class="{ used: p <= used(f.key) }" :disabled="!canEdit"
              :aria-label="st('useFeature', { name: nameOf(f.key) })" @click="togglePip(f.key, p - 1)" /></span>
            <small>{{ st('ft.left', { left: left(f.key), max: uses(f.key)!.max }) }}</small>
            <span class="sf-badge" :class="uses(f.key)!.recharge">{{ rechargeLabel(f.key) }}</span>
          </div>
          <div v-if="canEdit" class="sf-actions">
            <button v-if="f.key === 'monk.wholenessOfBody'" type="button" class="sf-btn heal" :disabled="!canRoll || left(f.key) <= 0" @click="healWith(f.key, `1d${martialDie}${signed(mod('wis'))}`, {}, 1)">
              <q-icon name="mdi-heart-plus" />{{ st('ft.roll', { dice: `1d${martialDie}${signed(mod('wis'))}` }) }}
            </button>
            <button v-if="f.key === 'warlock.darkOnesOwnLuck'" type="button" class="sf-btn" :disabled="!canRoll || left(f.key) <= 0" @click="useAndRoll(f.key, '1d10')">
              <q-icon name="mdi-clover" />{{ st('ft.roll', { dice: '1d10' }) }}
            </button>
            <q-select v-if="CARD_PICKS[f.key]" :model-value="choiceOf(s, f.key)[0] ?? null" :options="CARD_PICKS[f.key]!.options.map((o) => ({ value: o, label: st(`opt.${CARD_PICKS[f.key]!.group}.${o}`) }))"
              emit-value map-options dense outlined :label="st('ft.toChoose')" class="sf-pick" @update:model-value="setCardPick(f.key, $event)" />
          </div>
          <div v-if="open[f.key] && textFor(f.key)" class="sf-text">
            <p v-for="(para, i) in textFor(f.key)!.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
          </div>
        </div>
      </template>

      <!-- Species traits -->
      <div class="sf-rule"><span>{{ st('ft.speciesTraits') }} · {{ st(`species.${s.speciesKey}`) }}</span></div>
      <div v-for="key in speciesTraits" :key="key" class="sf-feat" :data-key="key">
        <div class="sf-head">
          <button type="button" class="sf-name" :aria-expanded="!!open[key]" @click="open[key] = !open[key]">
            <q-icon :name="open[key] ? 'expand_less' : 'expand_more'" size="16px" />{{ nameOf(key) }}
          </button>
        </div>
        <p v-if="speciesOptionLine(key)" class="sf-chosen" :class="{ missing: !s.speciesOption }">{{ speciesOptionLine(key) }}</p>
        <p v-if="speciesChoiceKeys[key] && choiceOf(s, speciesChoiceKeys[key]!).length" class="sf-chosen">{{ st('ft.chosen', { list: choiceOf(s, speciesChoiceKeys[key]!).map((k) => st(`skills.${k}`)).join(', ') }) }}</p>
        <p v-if="traitNote(key)" class="sf-note">{{ traitNote(key) }}</p>
        <div v-if="hasUses(key)" class="sf-uses-row">
          <span class="sf-pips"><button v-for="p in uses(key)!.max" :key="p" type="button" :class="{ used: p <= used(key) }" :disabled="!canEdit"
            :aria-label="st('useFeature', { name: nameOf(key) })" @click="togglePip(key, p - 1)" /></span>
          <small>{{ st('ft.left', { left: left(key), max: uses(key)!.max }) }}</small>
          <span class="sf-badge" :class="uses(key)!.recharge">{{ rechargeLabel(key) }}</span>
        </div>
        <div v-if="canEdit && canRoll" class="sf-actions">
          <button v-if="key === 'trait.dragonborn.breathWeapon' && dragonDamage" type="button" class="sf-btn" :disabled="left(key) <= 0" @click="useAndRoll(key, `${BREATH_DICE(s.level)}d10`)">
            <q-icon name="mdi-fire" />{{ st('ft.roll', { dice: `${BREATH_DICE(s.level)}d10` }) }}
          </button>
          <button v-if="key === 'trait.goliath.giantAncestry' && s.speciesOption && GIANT_DICE[s.speciesOption]" type="button" class="sf-btn" :disabled="left(key) <= 0"
            @click="useAndRoll(key, GIANT_DICE[s.speciesOption]!(mod('con')))">
            <q-icon name="mdi-dice-multiple" />{{ st('ft.roll', { dice: GIANT_DICE[s.speciesOption]!(mod('con')) }) }}
          </button>
        </div>
        <div v-if="open[key] && textFor(key)" class="sf-text">
          <p v-for="(para, i) in textFor(key)!.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
          <p v-if="s.speciesOption && SPECIES_OPTIONS[s.speciesKey] && key === OPTION_TRAIT[s.speciesKey] && ['drow', 'highElf', 'woodElf', 'abyssal', 'chthonic', 'infernal'].includes(s.speciesOption)" class="sf-opt">{{ st(`speciesOptInfo.${s.speciesOption}`) }}</p>
        </div>
      </div>

      <!-- Feats -->
      <div class="sf-rule"><span>{{ st('ft.featsTitle') }}</span></div>
      <div v-for="f in feats" :key="f.id" class="sf-feat" :data-key="featText(f.key)">
        <div class="sf-head">
          <button type="button" class="sf-name" :aria-expanded="!!open[`feat-${f.id}`]" @click="open[`feat-${f.id}`] = !open[`feat-${f.id}`]">
            <q-icon :name="open[`feat-${f.id}`] ? 'expand_less' : 'expand_more'" size="16px" />{{ nameOf(featText(f.key)) }}
          </button>
          <span class="sf-lv">{{ f.origin }}</span>
        </div>
        <p class="sf-note">{{ featCat(f.key) }}<template v-if="f.abilities.length"> · {{ f.abilities.map((a) => `+1 ${st(`abbr.${a}`)}`).join(', ') }}</template></p>
        <div v-if="hasUses(featText(f.key))" class="sf-uses-row">
          <span class="sf-pips"><button v-for="p in uses(featText(f.key))!.max" :key="p" type="button" :class="{ used: p <= used(featText(f.key)) }" :disabled="!canEdit"
            :aria-label="st('useFeature', { name: nameOf(featText(f.key)) })" @click="togglePip(featText(f.key), p - 1)" /></span>
          <span class="sf-badge" :class="uses(featText(f.key))!.recharge">{{ rechargeLabel(featText(f.key)) }}</span>
        </div>
        <div v-if="open[`feat-${f.id}`] && textFor(featText(f.key))" class="sf-text">
          <p v-if="textFor(featText(f.key))!.p" class="sf-pre">{{ textFor(featText(f.key))!.p }}</p>
          <p v-for="(para, i) in textFor(featText(f.key))!.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
        </div>
      </div>

      <!-- Training and languages -->
      <div class="sf-rule"><span>{{ st('ft.trainingAuto') }}</span></div>
      <ul class="sf-train">
        <li>{{ st('ft.trainingArmor', { list: training.armor }) }}</li>
        <li>{{ st('ft.trainingWeapons', { list: training.weapons }) }}</li>
        <li>{{ st('ft.trainingTools', { list: training.tools }) }}</li>
        <li>{{ st('ft.languagesAuto') }} : {{ languagesKnown }}</li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.sf-faint { color: var(--ink-3); font-size: 0.78rem; }
.sf-rule { display: flex; align-items: center; gap: 10px; margin: 14px 0 8px; color: var(--ink-2); }
.sf-rule::before, .sf-rule::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, var(--gold) 30%, var(--gold) 70%, transparent); opacity: 0.7; }
.sf-rule span { font-family: 'New Rocker', Georgia, serif; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 8px; text-align: center; }
.sf-feat { padding: 8px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); margin-bottom: 8px; }
.sf-feat.act { border-color: var(--crimson); box-shadow: 0 0 0 1px var(--crimson) inset; }
.sf-head { display: flex; align-items: center; gap: 8px; }
.sf-name { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 2px; border: 0; background: none; padding: 0; font: 400 1rem 'New Rocker', Georgia, serif; text-align: left; cursor: pointer; color: var(--ink); }
.sf-lv { font-size: 0.64rem; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--line); color: var(--ink-2); background: var(--seal); white-space: nowrap; }
.sf-note, .sf-chosen { margin: 4px 0 0; font-size: 0.74rem; color: var(--ink-2); }
.sf-chosen { color: var(--crimson); font-weight: 600; }
.sf-chosen.missing { color: var(--bad); font-style: italic; }
.sf-uses-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 6px; font-size: 0.72rem; color: var(--ink-2); }
.sf-pips { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.sf-pips button { width: 13px; height: 13px; padding: 0; border-radius: 50%; background: var(--gold); border: 1px solid var(--gold); }
.sf-pips.many button { width: 10px; height: 10px; }
.sf-pips button.used { background: transparent; }
.sf-pips button:not(:disabled) { cursor: pointer; }
.sf-pool { font-weight: 600; color: var(--ink); }
.sf-uses-row input { width: 64px; padding: 3px 6px; border-radius: 7px; border: 1px solid var(--line); background: var(--seal); color: var(--ink); font: 600 0.8rem Inter, sans-serif; }
.sf-badge { font-size: 0.62rem; padding: 1px 7px; border-radius: 999px; background: var(--seal); border: 1px solid var(--line); }
.sf-badge.short { color: var(--temp); }
.sf-badge.long { color: var(--ink-2); }
.sf-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
.sf-actions:empty { display: none; }
.sf-btn { border: 1px solid var(--line); background: var(--seal); border-radius: 8px; padding: 4px 10px; font-size: 0.74rem; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; color: var(--ink); }
.sf-btn .q-icon { font-size: 15px; }
.sf-btn:not(:disabled):hover { border-color: var(--gold); }
.sf-btn:disabled { opacity: 0.5; cursor: default; }
.sf-btn.heal { color: var(--good); }
.sf-btn.on { background: var(--crimson); color: var(--crimson-ink); border-color: transparent; }
.sf-warn { color: var(--bad); font-size: 0.7rem; }
.sf-pick { min-width: 180px; }
.sf-pick :deep(.q-field__native), .sf-pick :deep(.q-field__label) { color: var(--ink); }
.sf-text { margin-top: 6px; font-size: 0.78rem; color: var(--ink-2); line-height: 1.45; }
.sf-text p { margin: 0 0 5px; }
.sf-text strong { color: var(--ink); }
.sf-pre { font-style: italic; color: var(--ink-3); }
.sf-opt { border-left: 2px solid var(--gold); padding-left: 8px; }
.sf-train { margin: 0; padding-left: 18px; font-size: 0.78rem; color: var(--ink-2); }
.sf-train li { margin-bottom: 3px; }
</style>
