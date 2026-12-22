<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import {
  ABILITIES, BACKGROUNDS, BACKGROUND_KEYS, CLASSES, CLASS_KEYS, SKILLS, SKILL_KEYS, SPECIES, SPECIES_KEYS,
  type Ability, type Skill,
} from './data'
import {
  abilityMod, d20Formula, damageFormula, feetToMeters, hitDiceLeft, isBackgroundSkill, pactSlots, parseDamage,
  passivePerception, saveBonus, saveProficient, signed, skillBonus, skillLevel, speedFeet, spellAbility, spellAttack,
  spellDc, spellSlots, xpForNext, type RollMode,
} from './rules'
import { parseSheet, type Srd5eAttack, type Srd5eFeature, type Srd5eSheet } from './types'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { st } = useSystemI18n('srd5e')
const { locale } = useI18n()
const chatStore = ChatStore()
const campaignStore = CampaignStore()
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster')

const sheet = computed(() => parseSheet(props.sheetData))
const s = sheet

watch(sheet, (v) => {
  emit('summary', { resources: [{ key: 'hp', current: v.pvCurrent, max: v.pvMax, color: 'hp' }] })
}, { immediate: true })

const tab = ref<'main' | 'combat' | 'features'>('main')
const cls = computed(() => CLASSES[s.value.classKey])
const canRoll = computed(() => !!props.campaignId)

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

/** A D20 Test: the mode, the Exhaustion penalty, the label in the language of who rolls. */
function rollD20(e: MouseEvent | KeyboardEvent | undefined, bonus: number, label: string) {
  const mode = modeFor(e)
  const full = mode === 'normal' ? label : st('roll.modeSuffix', { label, mode: st(`mode.${mode}`) })
  return send(d20Formula(bonus, mode, s.value.exhaustion), full)
}

const abilityName = (a: Ability) => st(`abilities.${a}`)
const rollCheck = (e: MouseEvent, a: Ability) => rollD20(e, abilityMod(s.value, a), st('roll.check', { ability: abilityName(a) }))
const rollSave = (e: MouseEvent, a: Ability) => rollD20(e, saveBonus(s.value, a), st('roll.save', { ability: abilityName(a) }))
const rollSkill = (e: MouseEvent, k: Skill) =>
  rollD20(e, skillBonus(s.value, k), st('roll.skill', { skill: st(`skills.${k}`), ability: abilityName(SKILLS[k]) }))
// The Exhaustion penalty is already in the stored initiative: roll it without taking it off twice.
const rollInitiative = (e: MouseEvent) => rollD20(e, s.value.initiative + 2 * s.value.exhaustion, st('roll.initiative'))
const rollSpellAttack = (e: MouseEvent) => rollD20(e, spellAttack(s.value) ?? 0, st('roll.spellAttack'))

// ── Header ────────────────────────────────────────────────────────────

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

// ── Numbers of the top row ────────────────────────────────────────────

const numberFormat = computed(() => new Intl.NumberFormat(locale.value))
function distance(feet: number): string {
  return locale.value === 'fr' ? st('speedValue', { n: numberFormat.value.format(feetToMeters(feet)) }) : st('speedValue', { n: feet })
}
const speed = computed(() => distance(speedFeet(s.value)))
const darkvision = computed(() => SPECIES[s.value.speciesKey].darkvision)
const acFormula = computed(() => {
  if (s.value.acMode === 'manual') return st('acManual')
  const key = s.value.classKey === 'barbarian' || s.value.classKey === 'monk' ? s.value.classKey : 'default'
  return `${st('acUnarmored')} : ${st(`acUnarmoredFormula.${key}`)}`
})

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
async function shortRest() {
  await patch({ pactSlotsUsed: 0, features: rechargeFeatures(['short']) })
}
/** Long Rest: all HP and Hit Point Dice, spell slots, features; Exhaustion −1; Temporary HP end (Rules Glossary). */
async function longRest() {
  await patch({
    pvCurrent: s.value.pvMax, hpTemp: 0, hitDiceSpent: 0, deathSuccesses: 0, deathFailures: 0,
    exhaustion: Math.max(0, s.value.exhaustion - 1), spellSlotsUsed: Array(9).fill(0), pactSlotsUsed: 0,
    features: rechargeFeatures(['short', 'long']),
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

// ── Abilities and skills ──────────────────────────────────────────────

function setScore(a: Ability, value: number) {
  void patch({ abilities: { [a]: Math.min(30, Math.max(1, Math.round(value))) } })
}
function toggleExtraSave(a: Ability) {
  if ((cls.value.saves as readonly Ability[]).includes(a)) return
  const list = s.value.saveProfs.includes(a) ? s.value.saveProfs.filter((x) => x !== a) : [...s.value.saveProfs, a]
  void patch({ saveProfs: list })
}
/** none → proficiency → Expertise → none; a background skill stays at least proficient. */
function cycleSkill(k: Skill) {
  const level = skillLevel(s.value, k)
  const next = level === 2 ? (isBackgroundSkill(s.value, k) ? 1 : 0) : level + 1
  void patch({ skills: { [k]: next } })
}
const sortedSkills = computed(() => [...SKILL_KEYS].sort((a, b) => st(`skills.${a}`).localeCompare(st(`skills.${b}`), locale.value)))
function profLabel(level: number, k?: Skill) {
  if (k && level === 1 && isBackgroundSkill(s.value, k)) return st('profBackground')
  return level === 2 ? st('profExpertise') : level === 1 ? st('profOn') : st('profNone')
}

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

/** Attacks whose last roll was a Critical Hit: their next damage doubles the dice. */
const critReady = reactive<Record<string, boolean>>({})
async function rollAttack(e: MouseEvent, a: Srd5eAttack) {
  const t = props.target
  const label = t ? st('roll.attackOn', { name: a.name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name: a.name })
  const msg = await rollD20(e, attackBonus(a), label)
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
  <div class="dnd-sheet" :class="{ compact }">

    <!-- ═══ Compact: HP and AC ═══ -->
    <template v-if="compact">
      <div class="dnd-compact">
        <q-icon name="mdi-heart" color="red-4" size="14px" />
        <q-linear-progress :value="hpPercent / 100" color="red-6" track-color="grey-9" rounded size="10px" class="col" />
        <span class="dnd-compact-val">{{ s.pvCurrent }}/{{ s.pvMax }}<template v-if="s.hpTemp"> +{{ s.hpTemp }}</template></span>
        <span class="dnd-compact-ac"><q-icon name="mdi-shield-half-full" size="13px" />{{ s.ac }}</span>
      </div>
    </template>

    <template v-else>

      <!-- ═══ Identity ═══ -->
      <header class="dnd-head">
        <div class="dnd-ident">
          <template v-if="canEdit">
            <q-select :model-value="s.classKey" :options="classOptions" emit-value map-options dense outlined dark :label="st('class')" class="dnd-select" @update:model-value="patch({ classKey: $event })" />
            <q-input :model-value="s.level" type="number" min="1" max="20" dense outlined dark :label="st('level')" class="dnd-level" @change="patch({ level: Number($event) })" />
            <q-select :model-value="s.speciesKey" :options="speciesOptions" emit-value map-options dense outlined dark :label="st('speciesLabel')" class="dnd-select" @update:model-value="patch({ speciesKey: $event })" />
            <q-select :model-value="s.backgroundKey" :options="backgroundOptions" emit-value map-options dense outlined dark :label="st('background')" class="dnd-select" @update:model-value="patch({ backgroundKey: $event })" />
          </template>
          <p v-else class="dnd-ident-text">
            {{ st(`classes.${s.classKey}`) }} · {{ st('levelShort', { n: s.level }) }} · {{ st(`species.${s.speciesKey}`) }} · {{ st(`backgrounds.${s.backgroundKey}`) }}
          </p>
        </div>
        <p class="dnd-sub">{{ backgroundInfo }}</p>
        <div class="dnd-head-row">
          <label class="dnd-xp">
            {{ st('xp') }}
            <input v-if="canEdit" type="number" min="0" :value="s.xp" :aria-label="st('xp')" @change="patch({ xp: Number(($event.target as HTMLInputElement).value) })">
            <b v-else>{{ s.xp }}</b>
            <small>{{ nextXp == null ? st('xpMax') : st('xpNext', { n: nextXp }) }}</small>
          </label>
          <button type="button" class="dnd-insp" :class="{ on: s.inspiration }" :aria-pressed="s.inspiration" :disabled="!canEdit" @click="patch({ inspiration: !s.inspiration })">
            <q-icon name="mdi-star-four-points" size="14px" />{{ st('inspiration') }}
            <q-tooltip>{{ st('inspirationTip') }}</q-tooltip>
          </button>
          <div v-if="canRoll" class="dnd-mode" role="radiogroup" :aria-label="st('modeLabel')">
            <button v-for="m in (['dis', 'normal', 'adv'] as const)" :key="m" type="button" role="radio" :aria-checked="rollMode === m" :class="{ on: rollMode === m, [m]: true }" @click="rollMode = m">
              {{ st(`mode.${m}`) }}
            </button>
            <q-tooltip>{{ st('modeTip') }}</q-tooltip>
          </div>
        </div>
      </header>

      <!-- ═══ Combat numbers ═══ -->
      <section class="dnd-stats">
        <div class="dnd-stat dnd-ac" :class="{ editable: canEdit }" :tabindex="canEdit ? 0 : -1">
          <span class="dnd-stat-val">{{ s.ac }}</span><span class="dnd-stat-lab">{{ st('ac') }}</span>
          <q-tooltip>{{ st('acLong') }} — {{ acFormula }}<template v-if="s.shield"> + 2</template></q-tooltip>
          <q-menu v-if="canEdit" class="sg-pop dnd-pop" anchor="bottom left" self="top left">
            <div class="dnd-pop-body">
              <q-btn-toggle :model-value="s.acMode" no-caps dense unelevated toggle-color="primary" :options="[{ value: 'unarmored', label: st('acUnarmored') }, { value: 'manual', label: st('acManual') }]" @update:model-value="patch({ acMode: $event })" />
              <q-input v-if="s.acMode === 'manual'" :model-value="s.acManual" type="number" dense outlined dark :label="st('acValue')" @change="patch({ acManual: Number($event) })" />
              <q-toggle :model-value="s.shield" :label="st('shield')" :disable="s.classKey === 'monk' && s.acMode === 'unarmored'" @update:model-value="patch({ shield: $event })" />
              <small v-if="s.classKey === 'monk' && s.acMode === 'unarmored'" class="dnd-hint">{{ st('shieldMonk') }}</small>
              <q-input :model-value="s.acBonus" type="number" dense outlined dark :label="st('acBonus')" @change="patch({ acBonus: Number($event) })" />
            </div>
          </q-menu>
        </div>
        <button type="button" class="dnd-stat" :disabled="!canRoll" :aria-label="`${st('initiative')} ${signed(s.initiative)}`" @click="rollInitiative">
          <span class="dnd-stat-val">{{ signed(s.initiative) }}</span><span class="dnd-stat-lab">{{ st('initiative') }}</span>
        </button>
        <div class="dnd-stat"><span class="dnd-stat-val dnd-stat-val--sm">{{ speed }}</span><span class="dnd-stat-lab">{{ st('speed') }}</span></div>
        <div class="dnd-stat"><span class="dnd-stat-val">{{ signed(s.proficiencyBonus) }}</span><span class="dnd-stat-lab">{{ st('proficiencyShort') }}</span>
          <q-tooltip>{{ st('proficiency') }}</q-tooltip></div>
        <div class="dnd-stat"><span class="dnd-stat-val">{{ passivePerception(s) }}</span><span class="dnd-stat-lab">{{ st('passive') }}</span></div>
      </section>
      <p class="dnd-sub">
        {{ st('size', { size: SPECIES[s.speciesKey].sizes.map((z) => st(`sizes.${z}`)).join(' / ') }) }}
        <template v-if="darkvision"> · {{ st('darkvision', { n: locale === 'fr' ? numberFormat.format(feetToMeters(darkvision)) : darkvision }) }}</template>
      </p>

      <!-- ═══ Hit Points ═══ -->
      <section class="dnd-hp" :aria-label="st('hp')">
        <div class="dnd-hp-top">
          <q-icon name="mdi-heart" color="red-4" size="16px" />
          <span class="dnd-hp-lab">{{ st('hp') }}</span>
          <span class="dnd-hp-val">
            {{ s.pvCurrent }} / <span :class="{ 'cursor-pointer': canEdit }">{{ s.pvMax }}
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
            </span>
            <span v-if="s.hpTemp" class="dnd-hp-temp">+{{ s.hpTemp }}</span>
          </span>
        </div>
        <q-linear-progress :value="hpPercent / 100" color="red-6" track-color="grey-9" rounded size="12px" />
        <div v-if="canEdit" class="dnd-hp-row">
          <q-input v-model.number="hpAmount" type="number" min="0" dense outlined dark :label="st('hpAmount')" class="dnd-hp-amount" @keyup.enter="applyDamage" />
          <q-btn unelevated dense no-caps color="red-8" :label="st('damage')" :disable="!hpAmount" @click="applyDamage" />
          <q-btn unelevated dense no-caps color="green-8" :label="st('heal')" :disable="!hpAmount" @click="applyHeal" />
          <q-input :model-value="s.hpTemp" type="number" min="0" dense outlined dark :label="st('hpTemp')" class="dnd-hp-amount" @change="patch({ hpTemp: Number($event) })" />
        </div>
        <div class="dnd-hp-row">
          <span class="dnd-dice">{{ st('hitDice') }} <b>{{ st('hitDiceLeft', { left: hitDiceLeft(s), total: s.level, die: cls.hitDie }) }}</b></span>
          <q-btn v-if="canEdit" flat dense no-caps size="sm" icon="mdi-dice-multiple" :label="st('spendHitDie')" :disable="!canRoll || hitDiceLeft(s) <= 0 || s.pvCurrent <= 0" @click="spendHitDie" />
        </div>
        <div v-if="canEdit" class="dnd-hp-row">
          <q-btn flat dense no-caps size="sm" icon="mdi-coffee" :label="st('shortRest')" :disable="s.pvCurrent <= 0" @click="shortRest"><q-tooltip>{{ st('shortRestTip') }}</q-tooltip></q-btn>
          <q-btn flat dense no-caps size="sm" icon="mdi-weather-night" :label="st('longRest')" :disable="s.pvCurrent <= 0" @click="longRest"><q-tooltip>{{ st('longRestTip') }}</q-tooltip></q-btn>
        </div>

        <!-- Death Saving Throws, only at 0 HP -->
        <div v-if="s.pvCurrent === 0" class="dnd-death" role="group" :aria-label="st('deathSaves')">
          <span class="dnd-death-lab">{{ st('deathSaves') }}</span>
          <span class="dnd-pips ok" :aria-label="`${st('deathSuccesses')} ${s.deathSuccesses}/3`">
            <i v-for="n in 3" :key="n" :class="{ on: n <= s.deathSuccesses }" />
          </span>
          <span class="dnd-pips ko" :aria-label="`${st('deathFailures')} ${s.deathFailures}/3`">
            <i v-for="n in 3" :key="n" :class="{ on: n <= s.deathFailures }" />
          </span>
          <b v-if="isDead" class="dnd-dead">{{ st('dead') }}</b>
          <b v-else-if="isStable" class="dnd-stable">{{ st('stable') }}</b>
          <q-btn v-else-if="canEdit && canRoll" unelevated dense no-caps size="sm" color="primary" text-color="dark" :label="st('deathRoll')" @click="rollDeathSave" />
        </div>

        <div class="dnd-exh">
          <span>{{ st('exhaustion') }}</span>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="remove" :aria-label="`${st('exhaustion')} −1`" :disable="s.exhaustion <= 0" @click="patch({ exhaustion: s.exhaustion - 1 })" />
          <b>{{ s.exhaustion }}</b>
          <q-btn v-if="canEdit" flat round dense size="xs" icon="add" :aria-label="`${st('exhaustion')} +1`" :disable="s.exhaustion >= 6" @click="patch({ exhaustion: s.exhaustion + 1 })" />
          <small v-if="s.exhaustion >= 6" class="dnd-dead">{{ st('dead') }}</small>
          <small v-else-if="s.exhaustion">{{ st('exhaustionEffect', { d20: 2 * s.exhaustion, speed: locale === 'fr' ? numberFormat.format(feetToMeters(5 * s.exhaustion)) : 5 * s.exhaustion }) }}</small>
          <small v-else class="dnd-muted">{{ st('exhaustionNone') }}</small>
        </div>
      </section>

      <!-- ═══ Tabs ═══ -->
      <q-tabs v-model="tab" dense no-caps align="justify" class="dnd-tabs">
        <q-tab name="main" :label="st('tabs.main')" />
        <q-tab name="combat" :label="st('tabs.combat')" />
        <q-tab name="features" :label="st('tabs.features')" />
      </q-tabs>

      <!-- Abilities + skills -->
      <div v-show="tab === 'main'" class="dnd-panel">
        <div class="dnd-abilities">
          <div v-for="a in ABILITIES" :key="a" class="dnd-ab">
            <button type="button" class="dnd-ab-main" :disabled="!canRoll" :aria-label="st('roll.check', { ability: abilityName(a) })" @click="rollCheck($event, a)">
              <span class="dnd-ab-name">{{ abilityName(a) }}</span>
              <span class="dnd-ab-mod">{{ signed(abilityMod(s, a)) }}</span>
            </button>
            <span class="dnd-ab-score" :class="{ 'cursor-pointer': canEdit }" :aria-label="`${st('score')} ${s.abilities[a]}`">
              {{ s.abilities[a] }}
              <q-popup-edit v-if="canEdit" :model-value="s.abilities[a]" v-slot="scope" @save="(v: unknown) => setScore(a, Number(v))">
                <q-input v-model.number="scope.value" type="number" min="1" max="30" dense autofocus outlined dark :label="`${abilityName(a)} — ${st('score')}`" @keyup.enter="scope.set" />
              </q-popup-edit>
            </span>
            <div class="dnd-ab-save">
              <button type="button" class="dnd-prof" :class="{ on: saveProficient(s, a) }" :disabled="!canEdit || (cls.saves as readonly string[]).includes(a)"
                :aria-label="`${st('save')} ${abilityName(a)} : ${saveProficient(s, a) ? st('profOn') : st('profNone')}`" :aria-pressed="saveProficient(s, a)" @click="toggleExtraSave(a)" />
              <button type="button" class="dnd-roll-btn" :disabled="!canRoll" :aria-label="st('roll.save', { ability: abilityName(a) })" @click="rollSave($event, a)">
                {{ st('saveShort') }} {{ signed(saveBonus(s, a)) }}
              </button>
            </div>
          </div>
        </div>

        <h3 class="dnd-h">{{ st('skillsTitle') }}</h3>
        <ul class="dnd-skills">
          <li v-for="k in sortedSkills" :key="k" class="dnd-skill">
            <button type="button" class="dnd-prof" :class="{ on: skillLevel(s, k) >= 1, exp: skillLevel(s, k) === 2 }" :disabled="!canEdit"
              :aria-label="`${st(`skills.${k}`)} : ${profLabel(skillLevel(s, k), k)}`" @click="cycleSkill(k)">
              <q-tooltip>{{ profLabel(skillLevel(s, k), k) }}</q-tooltip>
            </button>
            <button type="button" class="dnd-skill-btn" :disabled="!canRoll" @click="rollSkill($event, k)">
              <span class="dnd-skill-name">{{ st(`skills.${k}`) }} <small>{{ st(`abbr.${SKILLS[k]}`) }}</small></span>
              <b>{{ signed(skillBonus(s, k)) }}</b>
            </button>
          </li>
        </ul>
      </div>

      <!-- Attacks + spellcasting -->
      <div v-show="tab === 'combat'" class="dnd-panel">
        <h3 class="dnd-h">{{ st('attacks') }}</h3>
        <p v-if="!s.attacks.length" class="dnd-muted">{{ st('noAttacks') }}</p>
        <div v-for="a in s.attacks" :key="a.id" class="dnd-attack">
          <span class="dnd-attack-name">{{ a.name }}<small v-if="a.damageType">{{ a.damageType }}</small></span>
          <button type="button" class="dnd-roll-btn" :disabled="!canRoll" @click="rollAttack($event, a)">{{ st('attackRoll', { bonus: signed(attackBonus(a)) }) }}</button>
          <button type="button" class="dnd-roll-btn" :class="{ crit: critReady[a.id] }" :disabled="!canRoll || !damageFormula(a.damage, damageMod(a), false)" @click="rollDamage(a)">
            {{ st('damageRoll', { formula: damageFormula(a.damage, damageMod(a), !!critReady[a.id]) ?? a.damage }) }}
            <q-tooltip v-if="critReady[a.id]">{{ st('critReady') }}</q-tooltip>
          </button>
          <template v-if="canEdit">
            <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: a.name })" @click="openAttack(a)" />
            <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: a.name })" @click="removeAttack(a.id)" />
          </template>
        </div>
        <q-btn v-if="canEdit && !attackFormOpen" flat dense no-caps size="sm" icon="add" :label="st('addAttack')" @click="openAttack()" />
        <q-form v-if="attackFormOpen" class="dnd-form" @submit.prevent="saveAttack">
          <q-input v-model="attackDraft.name" dense outlined dark autofocus :label="st('attackName')" />
          <q-select v-model="attackDraft.ability" :options="attackAbilityOptions" emit-value map-options dense outlined dark :label="st('attackAbility')" />
          <q-input v-model="attackDraft.damage" dense outlined dark :label="st('attackDamage')" :error="!parseDamage(attackDraft.damage)" :error-message="st('invalidDamage')" />
          <q-input v-model="attackDraft.damageType" dense outlined dark :label="st('attackDamageType')" />
          <q-input v-model.number="attackDraft.bonus" type="number" dense outlined dark :label="st('attackBonus')" />
          <q-toggle v-model="attackDraft.proficient" :label="st('attackProficient')" />
          <q-toggle v-model="attackDraft.addModifier" :label="st('attackAddMod')" />
          <div class="dnd-form-foot">
            <q-btn flat dense no-caps :label="st('cancel')" @click="attackFormOpen = false" />
            <q-btn unelevated dense no-caps color="primary" text-color="dark" type="submit" :label="st('saveBtn')" :disable="!attackDraft.name.trim() || !parseDamage(attackDraft.damage)" />
          </div>
        </q-form>

        <h3 class="dnd-h">{{ st('spellcasting') }}</h3>
        <p v-if="!spellAbility(s)" class="dnd-muted">{{ st('notCaster') }}</p>
        <template v-else>
          <div class="dnd-stats dnd-stats--spell">
            <div class="dnd-stat"><span class="dnd-stat-val dnd-stat-val--sm">{{ st(`abbr.${spellAbility(s)}`) }}</span><span class="dnd-stat-lab">{{ st('spellAbility') }}</span></div>
            <div class="dnd-stat"><span class="dnd-stat-val">{{ spellDc(s) }}</span><span class="dnd-stat-lab">{{ st('spellDc') }}</span></div>
            <button type="button" class="dnd-stat" :disabled="!canRoll" @click="rollSpellAttack">
              <span class="dnd-stat-val">{{ signed(spellAttack(s) ?? 0) }}</span><span class="dnd-stat-lab">{{ st('spellAttack') }}</span>
            </button>
          </div>
          <template v-if="slots.length">
            <h4 class="dnd-h4">{{ st('spellSlots') }}</h4>
            <div v-for="(count, i) in slots" :key="i" class="dnd-slot-row">
              <span>{{ st('slotLevel', { n: i + 1 }) }}</span>
              <span class="dnd-pips slot">
                <button v-for="p in count" :key="p" type="button" :class="{ on: p <= (s.spellSlotsUsed[i] ?? 0) }" :disabled="!canEdit"
                  :aria-label="p <= (s.spellSlotsUsed[i] ?? 0) ? st('slotFree', { n: i + 1 }) : st('slotUse', { n: i + 1 })" @click="toggleSlot(i, p - 1)" />
              </span>
            </div>
          </template>
          <template v-if="pact">
            <h4 class="dnd-h4">{{ st('pactMagic') }}</h4>
            <div class="dnd-slot-row">
              <span>{{ st('pactSlots', { count: pact.count, level: pact.level }, pact.count) }}</span>
              <span class="dnd-pips slot">
                <button v-for="p in pact.count" :key="p" type="button" :class="{ on: p <= s.pactSlotsUsed }" :disabled="!canEdit"
                  :aria-label="p <= s.pactSlotsUsed ? st('slotFree', { n: pact.level }) : st('slotUse', { n: pact.level })" @click="togglePact(p - 1)" />
              </span>
            </div>
            <small class="dnd-muted">{{ st('pactRecharge') }}</small>
          </template>
        </template>
      </div>

      <!-- Features, training, languages, coins, notes -->
      <div v-show="tab === 'features'" class="dnd-panel">
        <h3 class="dnd-h">{{ st('featuresTitle') }}</h3>
        <p v-if="!s.features.length" class="dnd-muted">{{ st('noFeatures') }}</p>
        <div v-for="f in s.features" :key="f.id" class="dnd-feature">
          <div class="dnd-feature-head">
            <button type="button" class="dnd-feature-name" :aria-expanded="!!openFeatures[f.id]" @click="openFeatures[f.id] = !openFeatures[f.id]">
              <q-icon :name="openFeatures[f.id] ? 'expand_less' : 'expand_more'" size="16px" />{{ f.name }}
            </button>
            <span v-if="f.usesMax" class="dnd-pips slot">
              <button v-for="p in f.usesMax" :key="p" type="button" :class="{ on: p <= f.used }" :disabled="!canEdit" :aria-label="st('useFeature', { name: f.name })" @click="toggleUse(f, p - 1)" />
            </span>
            <small v-if="f.recharge" class="dnd-muted">{{ st(`recharge.${f.recharge}`) }}</small>
            <template v-if="canEdit">
              <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: f.name })" @click="openFeature(f)" />
              <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: f.name })" @click="removeFeature(f.id)" />
            </template>
          </div>
          <p v-if="openFeatures[f.id] && f.text" class="dnd-feature-text">{{ f.text }}</p>
        </div>
        <q-btn v-if="canEdit && !featureFormOpen" flat dense no-caps size="sm" icon="add" :label="st('addFeature')" @click="openFeature()" />
        <q-form v-if="featureFormOpen" class="dnd-form" @submit.prevent="saveFeature">
          <q-input v-model="featureDraft.name" dense outlined dark autofocus :label="st('featureName')" />
          <q-input v-model="featureDraft.text" type="textarea" autogrow dense outlined dark :label="st('featureText')" />
          <q-input v-model.number="featureDraft.usesMax" type="number" min="0" max="99" dense outlined dark :label="st('featureUses')" />
          <q-select v-model="featureDraft.recharge" :options="rechargeOptions" emit-value map-options dense outlined dark :label="st('featureRecharge')" />
          <div class="dnd-form-foot">
            <q-btn flat dense no-caps :label="st('cancel')" @click="featureFormOpen = false" />
            <q-btn unelevated dense no-caps color="primary" text-color="dark" type="submit" :label="st('saveBtn')" :disable="!featureDraft.name.trim()" />
          </div>
        </q-form>

        <h3 class="dnd-h">{{ st('currency') }}</h3>
        <div class="dnd-coins">
          <label v-for="c in COINS" :key="c" class="dnd-coin">
            <span>{{ st(`coins.${c}`) }}</span>
            <input v-if="canEdit" type="number" min="0" :value="s.currency[c]" :aria-label="st(`coins.${c}`)" @change="patch({ currency: { [c]: Number(($event.target as HTMLInputElement).value) } })">
            <b v-else>{{ s.currency[c] }}</b>
          </label>
        </div>

        <template v-for="key in (['training', 'languages', 'notes'] as const)" :key="key">
          <h3 class="dnd-h">{{ st(key) }}</h3>
          <q-input v-if="canEdit" v-model="drafts[key]" type="textarea" autogrow dense outlined dark :aria-label="st(key)" @blur="commitText(key)" />
          <p v-else class="dnd-feature-text">{{ s[key] || '—' }}</p>
        </template>
        <div v-if="canEdit" class="dnd-adjust">
          <q-input :model-value="s.initiativeBonus" type="number" dense outlined dark :label="st('initiativeBonus')" @change="patch({ initiativeBonus: Number($event) })" />
          <q-input :model-value="s.speedBonus" type="number" step="5" dense outlined dark :label="st('speedBonus')" @change="patch({ speedBonus: Number($event) })" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.dnd-sheet { color: var(--sh-ink); font-family: var(--sh-font); padding: 4px 2px; }
.dnd-muted { color: var(--sh-ink-faint); font-size: 0.75rem; }
.dnd-hint { color: var(--sh-ink-muted); font-size: 0.72rem; line-height: 1.3; }
.dnd-sub { margin: 4px 0 8px; color: var(--sh-ink-muted); font-size: 0.72rem; }

.dnd-compact { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; }
.dnd-compact-val { font-weight: 600; white-space: nowrap; }
.dnd-compact-ac { display: inline-flex; align-items: center; gap: 2px; color: var(--sh-ink-muted); }

.dnd-ident { display: flex; flex-wrap: wrap; gap: 6px; }
.dnd-select { flex: 1 1 140px; min-width: 0; }
.dnd-level { flex: 0 0 72px; }
.dnd-ident-text { margin: 0; font-family: var(--sh-title-font); font-size: 1.05rem; }
.dnd-head-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dnd-xp { display: inline-flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--sh-ink-muted); }
.dnd-xp input { width: 80px; }
.dnd-xp small { color: var(--sh-ink-faint); }
.dnd-xp input, .dnd-coin input {
  background: var(--sh-surface-raised); color: var(--sh-ink); border: 1px solid var(--sh-line); border-radius: 6px; padding: 3px 6px; font: inherit;
}
.dnd-insp, .dnd-mode button {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; font: inherit; font-size: 0.72rem;
  color: var(--sh-ink-muted); background: var(--sh-surface); border: 1px solid var(--sh-line); cursor: pointer;
}
.dnd-insp.on { color: var(--sh-accent-ink); background: var(--sh-accent); border-color: var(--sh-accent); }
.dnd-insp:disabled { cursor: default; }
.dnd-mode { display: inline-flex; gap: 2px; margin-left: auto; }
.dnd-mode button.on.normal { color: var(--sh-ink); border-color: var(--sh-ink-muted); }
.dnd-mode button.on.adv { color: #86efac; border-color: #86efac; }
.dnd-mode button.on.dis { color: #fca5a5; border-color: #fca5a5; }

.dnd-stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-top: 10px; }
.dnd-stats--spell { grid-template-columns: repeat(3, 1fr); }
.dnd-stat {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 4px; min-height: 56px;
  background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 8px; color: inherit; font: inherit; text-align: center;
}
button.dnd-stat:not(:disabled), .dnd-stat.editable { cursor: pointer; }
button.dnd-stat:not(:disabled):hover, .dnd-stat.editable:hover { border-color: color-mix(in srgb, var(--sh-accent) 50%, transparent); }
.dnd-stat-val { font-size: 1.25rem; font-weight: 700; line-height: 1; }
.dnd-stat-val--sm { font-size: 0.95rem; }
.dnd-stat-lab { font-size: 0.6rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--sh-ink-muted); }
.dnd-ac { border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent); }
.dnd-pop-body { display: flex; flex-direction: column; gap: 8px; padding: 10px; min-width: 240px; max-width: 320px; }
.dnd-rolls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }

.dnd-hp { display: flex; flex-direction: column; gap: 6px; padding: 8px; margin-bottom: 8px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 8px; }
.dnd-hp-top { display: flex; align-items: center; gap: 6px; }
.dnd-hp-lab { flex: 1; font-weight: 600; font-size: 0.82rem; }
.dnd-hp-val { font-weight: 700; }
.dnd-hp-temp { margin-left: 4px; color: #93c5fd; }
.dnd-hp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dnd-hp-amount { width: 110px; }
.dnd-dice { font-size: 0.75rem; color: var(--sh-ink-muted); }
.dnd-death { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 4px; border-top: 1px solid var(--sh-line); font-size: 0.75rem; }
.dnd-death-lab { flex-basis: 100%; color: var(--sh-ink-muted); }
.dnd-pips { display: inline-flex; gap: 4px; }
.dnd-pips i, .dnd-pips button {
  width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--sh-ink-faint); background: transparent; padding: 0;
}
.dnd-pips button:not(:disabled) { cursor: pointer; }
.dnd-pips.ok i.on { background: #4ade80; border-color: #4ade80; }
.dnd-pips.ko i.on { background: #f87171; border-color: #f87171; }
.dnd-pips.slot button { border-color: var(--sh-accent); background: var(--sh-accent); }
.dnd-pips.slot button.on { background: transparent; border-color: var(--sh-ink-faint); }
.dnd-dead { color: #f87171; }
.dnd-stable { color: #4ade80; }
.dnd-exh { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--sh-ink-muted); }
.dnd-exh b { color: var(--sh-ink); min-width: 10px; text-align: center; }

.dnd-tabs { margin: 4px 0 8px; border-bottom: 1px solid var(--sh-line); }
.dnd-panel { display: flex; flex-direction: column; gap: 6px; }
.dnd-h { margin: 10px 0 2px; font-family: var(--sh-title-font); font-size: 1.05rem; font-weight: 400; }
.dnd-h4 { margin: 8px 0 0; font-size: 0.78rem; color: var(--sh-ink-muted); font-weight: 600; }

.dnd-abilities { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.dnd-ab { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 10px; }
.dnd-ab-main { display: flex; flex-direction: column; align-items: center; background: none; border: 0; color: inherit; font: inherit; padding: 0; }
.dnd-ab-main:not(:disabled) { cursor: pointer; }
.dnd-ab-main:not(:disabled):hover .dnd-ab-mod { color: var(--sh-accent); }
.dnd-ab-name { font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--sh-ink-muted); }
.dnd-ab-mod { font-size: 1.6rem; font-weight: 700; line-height: 1.1; }
.dnd-ab-score { font-size: 0.75rem; padding: 0 8px; border: 1px solid var(--sh-line); border-radius: 999px; }
.dnd-ab-save { display: flex; align-items: center; gap: 4px; margin-top: 2px; }

/* Proficiency marker: well visible (filled = proficient, double ring = Expertise) */
.dnd-prof {
  width: 14px; height: 14px; flex: none; border-radius: 50%; border: 2px solid var(--sh-ink-faint); background: transparent; padding: 0;
}
.dnd-prof:not(:disabled) { cursor: pointer; }
.dnd-prof.on { background: var(--sh-accent); border-color: var(--sh-accent); }
.dnd-prof.exp { box-shadow: 0 0 0 2px var(--sh-surface), 0 0 0 4px var(--sh-accent); }
.dnd-roll-btn {
  padding: 2px 8px; border-radius: 6px; font: inherit; font-size: 0.75rem; color: var(--sh-ink);
  background: var(--sh-surface-raised); border: 1px solid var(--sh-line); white-space: nowrap;
}
.dnd-roll-btn:not(:disabled) { cursor: pointer; }
.dnd-roll-btn:not(:disabled):hover { border-color: var(--sh-accent); }
.dnd-roll-btn.crit { border-color: #86efac; color: #86efac; }

.dnd-skills { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; }
.dnd-skill { display: flex; align-items: center; gap: 6px; }
.dnd-skill-btn { flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 3px 4px; border-radius: 6px; background: none; border: 0; color: inherit; font: inherit; font-size: 0.78rem; text-align: left; }
.dnd-skill-btn:not(:disabled) { cursor: pointer; }
.dnd-skill-btn:not(:disabled):hover { background: var(--sh-surface); }
.dnd-skill-name small { color: var(--sh-ink-faint); font-size: 0.62rem; }

.dnd-attack { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 8px; }
.dnd-attack-name { flex: 1; min-width: 100px; font-weight: 600; font-size: 0.82rem; }
.dnd-attack-name small { display: block; font-weight: 400; color: var(--sh-ink-faint); }
.dnd-form { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px dashed var(--sh-line); border-radius: 8px; }
.dnd-form-foot { display: flex; justify-content: flex-end; gap: 6px; }
.dnd-slot-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 0.78rem; }

.dnd-feature { padding: 4px 6px; background: var(--sh-surface); border: 1px solid var(--sh-line); border-radius: 8px; }
.dnd-feature-head { display: flex; align-items: center; gap: 6px; }
.dnd-feature-name { flex: 1; display: inline-flex; align-items: center; gap: 2px; background: none; border: 0; color: inherit; font: inherit; font-weight: 600; font-size: 0.82rem; text-align: left; cursor: pointer; }
.dnd-feature-text { margin: 4px 0 0; white-space: pre-wrap; font-size: 0.78rem; color: var(--sh-ink-muted); }
.dnd-coins { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.dnd-coin { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 0.7rem; color: var(--sh-ink-muted); }
.dnd-coin input { width: 100%; text-align: center; }
.dnd-adjust { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }

/* Narrow sheet (combat panel, phone): the sheet adapts to its own width */
@container sheet (max-width: 520px) {
  .dnd-stats { grid-template-columns: repeat(3, 1fr); }
  .dnd-skills { grid-template-columns: 1fr; }
  .dnd-mode { margin-left: 0; }
}
@container sheet (max-width: 360px) {
  .dnd-abilities { grid-template-columns: repeat(2, 1fr); }
  .dnd-coins { grid-template-columns: repeat(3, 1fr); }
}
@media (pointer: coarse) {
  .dnd-prof { width: 22px; height: 22px; }
  .dnd-pips button { width: 20px; height: 20px; }
}
</style>
