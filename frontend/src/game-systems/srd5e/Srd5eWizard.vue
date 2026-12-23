<script setup lang="ts">
// Guided creation of a 5E character (SRD 5.2.1, "Character Creation"): class, origin (background, species,
// languages), ability scores (Standard Array, Point Cost or 4d6, then the background's +2/+1 or +1/+1/+1),
// skills and level 1 choices, starting equipment (A or B), summary. Creates a level 1 character.
// Each step is a component of `wizard/`; their shared state comes from wizardContext.
import { computed, ref, watch } from 'vue'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel'
import { InventoryStore } from 'src/stores/inventory'
import { CharacterStore } from 'src/stores/character'
import { apiErrorMessage } from 'src/plugin/apiError'
import notify from 'src/plugin/notify'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { ABILITIES, SKILL_KEYS } from './data'
import type { Srd5eSheet } from './types'
import { STEPS, type Step } from './wizard/useWizardDraft'
import { provideWizard } from './wizard/wizardContext'
import WizardAbilities from './wizard/WizardAbilities.vue'
import WizardChoices from './wizard/WizardChoices.vue'
import WizardClass from './wizard/WizardClass.vue'
import WizardEquipment from './wizard/WizardEquipment.vue'
import WizardOrigin from './wizard/WizardOrigin.vue'
import WizardSummary from './wizard/WizardSummary.vue'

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

const {
  st, nameOf, d, reset, speciesOptions, baseScores, finalScores, classSkillDef, level1Choices, hasStyle, speciesChoiceList, proficientNow, feats,
  weapons, armorKey, shield, gold, items,
} = provideWizard(props)
const inventory = InventoryStore()
const characters = CharacterStore()

const step = ref<Step>('class')
const stepIndex = computed(() => STEPS.indexOf(step.value))
const busy = ref(false)

/** Starts again from the sheet (class, background, species already chosen there). */
watch(() => props.modelValue, (open) => {
  if (!open) return
  step.value = 'class'
  reset()
})
const close = () => emit('update:modelValue', false)
// Persistent (a click beside it must not lose the choices): Escape by hand, not while a list is open.
useEscapeToCancel(close, () => !props.modelValue || !!document.querySelector('.q-menu'))
const filled = computed(() => props.sheet.created || props.sheet.level > 1 || props.sheet.weapons.length > 0 || Object.keys(props.sheet.skills).length > 0)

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
        <WizardClass v-if="step === 'class'" :filled="filled" />
        <WizardOrigin v-else-if="step === 'origin'" />
        <WizardAbilities v-else-if="step === 'abilities'" />
        <WizardChoices v-else-if="step === 'choices'" />
        <WizardEquipment v-else-if="step === 'equipment'" />
        <WizardSummary v-else :missing="allMissing" />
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
.p5w-need { margin-right: auto; font-size: 0.74rem; color: var(--sd-ink-muted, #aeb9d3); }
</style>
