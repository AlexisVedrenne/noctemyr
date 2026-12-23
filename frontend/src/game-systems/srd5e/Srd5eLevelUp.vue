<script setup lang="ts">
// Level up (SRD 5.2.1, "Character Advancement"): Hit Points (fixed value or Hit Point Die roll), the features
// of the new level, the choices they ask for, the subclass at level 3, Ability Score Improvement or a feat
// (and the Epic Boon at 19), one more Weapon Mastery.
import { computed, reactive, ref, watch } from 'vue'
import { useSystemI18n } from '../core/useSystemI18n'
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue'
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel'
import notify from 'src/plugin/notify'
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto'
import { ABILITIES, CLASSES, SKILL_KEYS, XP_FOR_LEVEL, type Ability, type Skill } from './data'
import {
  ASI_LEVELS, CLASS_FEATURES, EPIC_BOON_LEVEL, FEATS, FEAT_KEYS, SUBCLASS_LEVEL, featureChoices, picked,
  type ChoiceDef, type FeatKey,
} from './progression'
import { effectiveAbilities, featKeys, modOf, pvMaxOf, signed, skillLevel } from './rules'
import { useSrdTexts } from './texts'
import Srd5eChoice from './Srd5eChoice.vue'
import type { Srd5eFeat, Srd5eSheet } from './types'

const props = defineProps<{
  modelValue: boolean
  sheet: Srd5eSheet
  canRoll: boolean
  patch: (fields: Partial<Record<keyof Srd5eSheet, unknown>>) => Promise<void>
  send: (formula: string, label: string) => Promise<ChatMessageDto | null>
}>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { st } = useSystemI18n('srd5e')
const { nameOf, textOf } = useSrdTexts()
const s = computed(() => props.sheet)
const next = computed(() => Math.min(20, s.value.level + 1))
const die = computed(() => CLASSES[s.value.classKey].hitDie)
const fixed = computed(() => die.value / 2 + 1)
const con = computed(() => modOf(s.value.abilities.con))

const d = reactive({
  hpMode: 'fixed' as 'fixed' | 'roll',
  rolled: null as number | null,
  subclass: true,
  choices: {} as Record<string, string[]>,
  style: [] as string[],
  asiMode: 'asi' as 'asi' | 'feat',
  asiSplit: false,
  asi: [] as Ability[],
  feat: null as FeatKey | null,
  featAbility: null as Ability | null,
})
const busy = ref(false)
watch(() => props.modelValue, (open) => {
  if (!open) return
  Object.assign(d, { hpMode: s.value.hpMethod === 'rolled' ? 'roll' : 'fixed', rolled: null, subclass: s.value.subclass, choices: {}, style: [], asiMode: 'asi', asiSplit: false, asi: [], feat: null, featAbility: null })
})
const close = () => emit('update:modelValue', false)
useEscapeToCancel(close, () => !props.modelValue || !!document.querySelector('.q-menu'))

// ── Hit Points ─────────────────────────────────────────────────────────

async function rollHp() {
  busy.value = true
  try {
    if (props.canRoll) {
      const msg = await props.send(`1d${die.value}`, `${st('lvl.hp')} — ${st('levelShort', { n: next.value })}`)
      d.rolled = msg?.diceTotal ?? null
    } else d.rolled = (crypto.getRandomValues(new Uint32Array(1))[0]! % die.value) + 1
  } finally { busy.value = false }
}
const gain = computed(() => Math.max(1, (d.hpMode === 'roll' ? (d.rolled ?? 0) : fixed.value) + con.value))

// ── What the level brings ──────────────────────────────────────────────

const progressNext = computed(() => ({ classKey: s.value.classKey, level: next.value, subclass: d.subclass }))
const newFeatures = computed(() => CLASS_FEATURES[s.value.classKey].filter((f) => f.level === next.value && (!f.sub || d.subclass) && !f.key.endsWith('.subclass')))
const isAsi = computed(() => ASI_LEVELS[s.value.classKey].includes(next.value))
const isEpic = computed(() => next.value === EPIC_BOON_LEVEL)
const choiceList = computed(() => featureChoices(s.value.classKey, next.value).filter((c) => c.def.kind !== 'style' && (!isSubclassChoice(c.key) || d.subclass)))
const styleChoice = computed(() => featureChoices(s.value.classKey, next.value).find((c) => c.def.kind === 'style' && (!isSubclassChoice(c.key) || d.subclass)) ?? null)
function isSubclassChoice(key: string): boolean {
  const base = key.split('@')[0]!.replace(/\.languages$/, '')
  return CLASS_FEATURES[s.value.classKey].find((f) => f.key === base)?.sub ?? false
}
const masteryNow = computed(() => CLASSES[s.value.classKey].masteries?.[s.value.level - 1] ?? 0)
const masteryNext = computed(() => CLASSES[s.value.classKey].masteries?.[next.value - 1] ?? 0)
const xpNeed = computed(() => XP_FOR_LEVEL[next.value - 1] ?? 0)

/** Skills proficient now (and Expertise), for the choices. */
const proficient = computed((): Skill[] => SKILL_KEYS.filter((k) => skillLevel(s.value, k) >= 1 || Object.entries(d.choices).some(([key, v]) => !key.includes('xpertise') && v.includes(k))))
const expert = computed((): Skill[] => SKILL_KEYS.filter((k) => skillLevel(s.value, k) === 2))
/** Options already taken (invocations, Metamagic, styles, languages). */
function takenFor(key: string): string[] {
  const base = key.split('@')[0]!
  if (base === 'warlock.eldritchInvocations' || base === 'sorcerer.metamagic') return picked(s.value.choices, base)
  if (base.endsWith('.languages') || base === 'rogue.thievesCant') return ['common', ...picked(s.value.choices, 'languages'), ...picked(s.value.choices, base)]
  return []
}
const takenStyles = computed(() => s.value.feats.filter((f) => FEATS[f.key].cat === 'fightingStyle').map((f) => f.key as string))
const setChoice = (key: string, v: string[]) => { d.choices = { ...d.choices, [key]: v } }

// ── Ability Score Improvement or feat ──────────────────────────────────

/** The cap of a score: 20, 30 for an Epic Boon's increase. */
const capOf = (key: FeatKey | 'asi') => (key !== 'asi' && FEATS[key].cat === 'epic' ? 30 : 20)
function toggleAsi(a: Ability) {
  if (!d.asiSplit) { d.asi = [a, a]; return }
  d.asi = d.asi.includes(a) ? d.asi.filter((x) => x !== a) : d.asi.length >= 2 ? [d.asi[1]!, a] : [...d.asi, a]
}
/** Feats the character qualifies for at the new level. */
const featOptions = computed(() => FEAT_KEYS.filter((k) => k !== 'abilityScoreImprovement').map((k) => {
  const f: { cat: string; level?: number; repeatable?: boolean } = FEATS[k]
  let why = ''
  if (f.level && next.value < f.level) why = st('lvl.prereq')
  if (f.cat === 'epic' && !isEpic.value && next.value < 19) why = st('lvl.prereq')
  if (f.cat === 'fightingStyle' && !CLASS_FEATURES[s.value.classKey].some((x) => x.key.endsWith('ightingStyle') && x.level <= next.value)) why = st('lvl.prereq')
  if (k === 'grappler' && s.value.abilities.str < 13 && s.value.abilities.dex < 13) why = st('lvl.prereq')
  if (k === 'boonOfSpellRecall' && !CLASSES[s.value.classKey].caster) why = st('lvl.prereq')
  if (!f.repeatable && featKeys(s.value).includes(k)) why = st('lvl.taken')
  return { value: k, label: nameOf(`feat.${k}`) || k, caption: `${st(`featCat.${f.cat}`)}${why ? ` · ${why}` : ''}`, disable: !!why }
}))
const featAsi = computed((): readonly Ability[] => {
  if (!d.feat) return []
  const asi = (FEATS[d.feat] as { asi?: readonly Ability[] | 'any' }).asi
  return asi === 'any' ? ABILITIES : asi ?? []
})
const featSkillDef = computed((): ChoiceDef | null => (d.feat === 'skilled' ? { kind: 'skills', count: 3 } : null))

// ── Checks and apply ───────────────────────────────────────────────────

const missing = computed(() => {
  const m: string[] = []
  if (d.hpMode === 'roll' && d.rolled == null) m.push(st('lvl.hp'))
  for (const c of choiceList.value) {
    const need = c.def.kind === 'style' ? 1 : c.def.count
    if ((d.choices[c.key] ?? []).length < need) m.push(nameOf(c.key.split('@')[0]!.replace(/\.languages$/, '')) || c.key)
  }
  if (styleChoice.value && !d.style.length) m.push(nameOf(styleChoice.value.key))
  if (isAsi.value || isEpic.value) {
    if (d.asiMode === 'asi' && d.asi.length < 2) m.push(st('lvl.asiOrFeat'))
    if (d.asiMode === 'feat') {
      if (!d.feat) m.push(st('lvl.featLabel'))
      else if (featAsi.value.length && !d.featAbility) m.push(st('lvl.featAbility'))
      else if (featSkillDef.value && (d.choices[`feat.skilled@${next.value}`] ?? []).length < 3) m.push(nameOf('feat.skilled'))
    }
  }
  return m
})

async function apply() {
  if (missing.value.length) return
  busy.value = true
  try {
    const L = next.value
    const fields: Partial<Record<keyof Srd5eSheet, unknown>> = { level: L, subclass: d.subclass }
    // Hit Points: a roll turns the sheet to "rolled" (earlier levels keep the fixed value).
    if (d.hpMode === 'roll' || s.value.hpMethod === 'rolled') {
      const rolls = [...s.value.hpRolls]
      while (rolls.length < L - 2) rolls.push(fixed.value)
      rolls[L - 2] = d.hpMode === 'roll' ? d.rolled! : fixed.value
      fields.hpMethod = 'rolled'
      fields.hpRolls = rolls
    }
    // Choices, skills (proficiency, Expertise).
    const choices = { ...s.value.choices, ...d.choices }
    const skills: Record<string, number> = {}
    for (const c of choiceList.value) {
      for (const k of d.choices[c.key] ?? []) {
        if (c.def.kind === 'skills') skills[k] = Math.max(1, skillLevel(s.value, k as Skill))
        if (c.def.kind === 'expertise') skills[k] = 2
      }
    }
    for (const k of d.choices[`feat.skilled@${L}`] ?? []) skills[k] = Math.max(1, skillLevel(s.value, k as Skill))
    fields.choices = choices
    if (Object.keys(skills).length) fields.skills = skills
    // Feats and Ability Score Increases (in the stored scores).
    const feats: Srd5eFeat[] = [...s.value.feats]
    const abilities = { ...s.value.baseAbilities }
    if (styleChoice.value) {
      const style = d.style[0]!
      if ((FEATS as Record<string, unknown>)[style]) feats.push({ id: crypto.randomUUID(), key: style as FeatKey, source: 'class', level: L, abilities: [] })
      else choices[styleChoice.value.key] = [style]
    }
    if (isAsi.value || isEpic.value) {
      const source = isEpic.value ? 'epic' : 'asi'
      if (d.asiMode === 'asi') {
        for (const a of d.asi) abilities[a] = Math.min(20, abilities[a] + 1)
        feats.push({ id: crypto.randomUUID(), key: 'abilityScoreImprovement', source, level: L, abilities: [...d.asi] })
      } else if (d.feat) {
        if (d.featAbility) abilities[d.featAbility] = Math.min(capOf(d.feat), abilities[d.featAbility] + 1)
        feats.push({ id: crypto.randomUUID(), key: d.feat, source, level: L, abilities: d.featAbility ? [d.featAbility] : [] })
      }
      fields.abilities = abilities
    }
    fields.feats = feats
    // What the maximum gains is added to the current HP too (the level's HP, Con, Draconic Resilience, Dwarven Toughness).
    const newMax = pvMaxOf({
      ...progressNext.value, speciesKey: s.value.speciesKey, abilities: effectiveAbilities(abilities, s.value.classKey, L),
      hpMethod: (fields.hpMethod as 'fixed' | 'rolled' | undefined) ?? s.value.hpMethod, hpRolls: (fields.hpRolls as number[] | undefined) ?? s.value.hpRolls, hpMaxBonus: s.value.hpMaxBonus,
    })
    fields.pvCurrent = Math.max(0, s.value.pvCurrent + newMax - s.value.pvMax)
    await props.patch(fields)
    notify.doneNotify(st('lvl.done', { n: L }))
    close()
  } finally { busy.value = false }
}
const subclassName = computed(() => nameOf(`${s.value.classKey}.subclassName`))
</script>

<template>
  <q-dialog :model-value="modelValue" persistent @update:model-value="emit('update:modelValue', $event)">
    <div class="seuil-dialog seuil-dialog--wide p5l" role="dialog" aria-labelledby="p5l-title">
      <SeuilDialogHead :title="st('lvl.title', { n: next })" :subtitle="`${st(`classes.${s.classKey}`)} · ${st('levelShort', { n: s.level })} → ${st('levelShort', { n: next })}`" icon="mdi-arrow-up-bold-circle" title-id="p5l-title" @close="close" />
      <div class="seuil-dialog-body p5l-body">
        <p v-if="s.xp < xpNeed" class="p5l-info">{{ st('lvl.xpLow', { xp: s.xp, need: xpNeed }) }}</p>

        <!-- Hit Points -->
        <section class="p5l-sec">
          <h3>{{ st('lvl.hp') }}</h3>
          <div class="p5l-row">
            <q-btn-toggle v-model="d.hpMode" no-caps unelevated toggle-color="primary" :options="[{ value: 'fixed', label: st('lvl.hpFixed', { n: fixed }) }, { value: 'roll', label: st('lvl.hpRoll', { die }) }]" />
            <q-btn v-if="d.hpMode === 'roll'" unelevated no-caps class="seuil-dialog-ok" icon="mdi-dice-multiple" :loading="busy" :label="d.rolled == null ? st('lvl.hpRoll', { die }) : st('lvl.hpRolled', { n: d.rolled })" @click="rollHp" />
          </div>
          <p class="p5l-info">{{ st('lvl.hpGain', { n: gain, con: signed(con) }) }}</p>
        </section>

        <!-- Subclass -->
        <section v-if="next === SUBCLASS_LEVEL" class="p5l-sec">
          <h3>{{ st('lvl.subclass', { name: subclassName }) }}</h3>
          <q-toggle v-model="d.subclass" :label="st('subclassToggle', { name: subclassName })" />
          <p v-if="textOf(`${s.classKey}.subclassName`)" class="p5l-info">{{ textOf(`${s.classKey}.subclassName`)!.t.join(' ') }}</p>
        </section>

        <!-- New features -->
        <section class="p5l-sec">
          <h3>{{ st('lvl.newFeatures') }}</h3>
          <ul class="p5l-feats">
            <li v-for="f in newFeatures" :key="f.key"><b>{{ nameOf(f.key) }}</b><small v-if="f.sub"> · {{ subclassName }}</small></li>
            <li v-if="isAsi && !newFeatures.some((f) => f.key.endsWith('abilityScoreImprovement'))"><b>{{ nameOf(`${s.classKey}.abilityScoreImprovement`) }}</b></li>
            <li v-if="masteryNext > masteryNow" class="p5l-note">{{ st('lvl.masteryMore') }}</li>
          </ul>
        </section>

        <!-- Choices -->
        <section v-if="choiceList.length || styleChoice" class="p5l-sec">
          <Srd5eChoice v-for="c in choiceList" :key="c.key" :model-value="d.choices[c.key] ?? []" :feature-key="c.key" :def="c.def"
            :proficient="c.def.kind === 'skills' ? SKILL_KEYS.filter((k) => skillLevel(s, k) >= 1) : proficient" :expert="expert" :taken="takenFor(c.key)" :level="next"
            @update:model-value="setChoice(c.key, $event)" />
          <Srd5eChoice v-if="styleChoice" v-model="d.style" :feature-key="styleChoice.key" :def="styleChoice.def" :taken="takenStyles" />
        </section>

        <!-- Ability Score Improvement / feat / Epic Boon -->
        <section v-if="isAsi || isEpic" class="p5l-sec">
          <h3>{{ isEpic ? st('lvl.epic') : st('lvl.asiOrFeat') }}</h3>
          <q-btn-toggle v-model="d.asiMode" no-caps unelevated toggle-color="primary" :options="[{ value: 'asi', label: nameOf('feat.abilityScoreImprovement') }, { value: 'feat', label: st('lvl.featLabel') }]" />
          <template v-if="d.asiMode === 'asi'">
            <q-btn-toggle :model-value="d.asiSplit" no-caps dense unelevated toggle-color="primary" class="p5l-split" :options="[{ value: false, label: st('lvl.asiTwo') }, { value: true, label: st('lvl.asiSplit') }]" @update:model-value="d.asiSplit = $event; d.asi = []" />
            <div class="p5l-abilities">
              <button v-for="a in ABILITIES" :key="a" type="button" class="p5l-ab" :class="{ on: d.asi.includes(a) }" :disabled="s.baseAbilities[a] >= 20 || (!d.asiSplit && s.baseAbilities[a] >= 19)" :aria-pressed="d.asi.includes(a)" @click="toggleAsi(a)">
                <b>{{ st(`abbr.${a}`) }}</b>
                <span>{{ s.baseAbilities[a] }} → {{ Math.min(20, s.baseAbilities[a] + d.asi.filter((x) => x === a).length) }}</span>
              </button>
            </div>
          </template>
          <template v-else>
            <q-select v-model="d.feat" :options="featOptions" emit-value map-options option-disable="disable" outlined dark :label="st('lvl.featLabel')" class="p5l-feat" @update:model-value="d.featAbility = null">
              <template #option="scope">
                <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
              </template>
            </q-select>
            <p v-if="d.feat && textOf(`feat.${d.feat}`)" class="p5l-info">{{ textOf(`feat.${d.feat}`)!.t.join(' ').replace(/\*\*/g, '') }}</p>
            <div v-if="featAsi.length" class="p5l-abilities">
              <span class="p5l-lbl">{{ st('lvl.featAbility') }}</span>
              <button v-for="a in featAsi" :key="a" type="button" class="p5l-ab" :class="{ on: d.featAbility === a }" :disabled="s.baseAbilities[a] >= capOf(d.feat!)" :aria-pressed="d.featAbility === a" @click="d.featAbility = a">
                <b>{{ st(`abbr.${a}`) }}</b><span>{{ s.baseAbilities[a] }}</span>
              </button>
            </div>
            <Srd5eChoice v-if="featSkillDef" :model-value="d.choices[`feat.skilled@${next}`] ?? []" feature-key="feat.skilled" :def="featSkillDef"
              :proficient="SKILL_KEYS.filter((k) => skillLevel(s, k) >= 1)" @update:model-value="setChoice(`feat.skilled@${next}`, $event)" />
          </template>
        </section>
        <p v-if="!choiceList.length && !styleChoice && !isAsi && !isEpic && next !== SUBCLASS_LEVEL" class="p5l-info">{{ st('lvl.nothingToChoose') }}</p>
      </div>
      <div class="seuil-dialog-foot">
        <span v-if="missing.length" class="p5l-need">{{ st('wiz.missing', { list: missing.join(', ') }) }}</span>
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="st('cancel')" @click="close" />
        <q-btn unelevated no-caps class="seuil-dialog-ok p5l-go" :disable="missing.length > 0" :loading="busy" :label="st('lvl.confirm', { n: next })" @click="apply" />
      </div>
    </div>
  </q-dialog>
</template>

<style scoped>
.p5l { width: min(760px, 96vw); max-width: 96vw; }
.p5l-body { max-height: min(70vh, 720px); }
.p5l-sec { margin-bottom: 14px; }
.p5l-sec h3 { font: 400 1.02rem var(--sd-display, 'New Rocker', serif); color: var(--sd-gold, #d8a93b); margin: 0 0 8px; }
.p5l-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.p5l-info { font-size: 0.78rem; color: var(--sd-ink-muted, #aeb9d3); margin: 6px 0; }
.p5l-feats { margin: 0; padding-left: 18px; font-size: 0.86rem; }
.p5l-feats small { color: var(--sd-ink-muted, #aeb9d3); }
.p5l-note { color: var(--sd-gold, #d8a93b); }
.p5l-split { margin: 8px 0; }
.p5l-abilities { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0; }
.p5l-lbl { font-size: 0.78rem; color: var(--sd-ink-muted, #aeb9d3); margin-right: 4px; }
.p5l-ab { display: flex; flex-direction: column; align-items: center; min-width: 64px; border: 1px solid rgba(216, 169, 59, 0.4); background: transparent; color: inherit; border-radius: 10px; padding: 6px 8px; cursor: pointer; }
.p5l-ab span { font-size: 0.72rem; color: var(--sd-ink-muted, #aeb9d3); }
.p5l-ab.on { background: var(--sd-gold, #d8a93b); color: #1d1206; border-color: transparent; }
.p5l-ab.on span { color: #1d1206; }
.p5l-ab:disabled { opacity: 0.4; cursor: default; }
.p5l-feat { margin-top: 8px; max-width: 420px; }
.p5l-need { margin-right: auto; font-size: 0.74rem; color: var(--sd-ink-muted, #aeb9d3); }
</style>
