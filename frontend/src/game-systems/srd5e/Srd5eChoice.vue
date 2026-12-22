<script setup lang="ts">
// One choice a feature asks for (guided creation, level up): N skills, N Expertise, N options (Metamagic,
// Eldritch Invocations, orders…), a Fighting Style, N languages. Official texts of the options on demand.
import { computed, reactive } from 'vue'
import { useSystemI18n } from '../core/useSystemI18n'
import { SKILL_KEYS, type Skill } from './data'
import { FIGHTING_STYLES, INVOCATION_REQS, RARE_LANGUAGES, STANDARD_LANGUAGES, type ChoiceDef } from './progression'
import { useSrdTexts } from './texts'

const props = withDefaults(defineProps<{
  /** Key of the feature (its name and text in texts/*.json). */
  featureKey: string
  def: ChoiceDef
  modelValue: string[]
  /** Skills already proficient (not offered again) and with Expertise. */
  proficient?: Skill[]
  expert?: Skill[]
  /** Options already taken elsewhere (styles, invocations, languages known). */
  taken?: string[]
  /** Class level, for invocation prerequisites. */
  level?: number
  /** Languages offered: the standard ones (creation) or all (features). */
  languages?: 'standard' | 'all'
  /** Title shown above (default: the feature's name). */
  title?: string
}>(), { proficient: () => [], expert: () => [], taken: () => [], level: 1, languages: 'all', title: '' })
const emit = defineEmits<{ (e: 'update:modelValue', v: string[]): void }>()

const { st } = useSystemI18n('srd5e')
const { nameOf, textOf } = useSrdTexts()
const open = reactive<Record<string, boolean>>({})

const count = computed(() => (props.def.kind === 'style' ? 1 : props.def.count))
/** The options offered, with their name, a text key (to read) and why one is not available. */
const options = computed((): { value: string; label: string; text?: string; disabled?: string }[] => {
  const d = props.def
  switch (d.kind) {
    case 'skills':
      return (d.from ?? SKILL_KEYS).map((k) => ({ value: k, label: st(`skills.${k}`), ...(props.proficient.includes(k) ? { disabled: st('lvl.taken') } : {}) }))
    case 'expertise':
      return props.proficient.filter((k) => !props.expert.includes(k) && (!d.from || d.from.includes(k))).map((k) => ({ value: k, label: st(`skills.${k}`) }))
    case 'languages': {
      const pool = props.languages === 'standard' ? STANDARD_LANGUAGES : [...STANDARD_LANGUAGES, ...RARE_LANGUAGES]
      return pool.filter((k) => !props.taken.includes(k)).map((k) => ({ value: k, label: st(`languageNames.${k}`) }))
    }
    case 'style':
      return [
        ...FIGHTING_STYLES.map((k) => ({ value: k, label: nameOf(`feat.${k}`) || k, text: `feat.${k}`, ...(props.taken.includes(k) ? { disabled: st('lvl.taken') } : {}) })),
        ...(d.alt ? [{ value: d.alt, label: st(`opt.style.${d.alt}`) }] : []),
      ]
    default:
      if (d.group === 'metamagic') {
        return d.options.map((k) => ({ value: k, label: nameOf(`metamagic.${k}`) || k, text: `metamagic.${k}`, ...(props.taken.includes(k) ? { disabled: st('lvl.taken') } : {}) }))
      }
      if (d.group === 'invocation') {
        return d.options.map((k) => {
          const req = INVOCATION_REQS[k]!
          const blocked = props.level < req.level || (req.needs && !props.taken.includes(req.needs) && !props.modelValue.includes(req.needs))
          const taken = props.taken.includes(k) && !req.repeatable
          return { value: k, label: nameOf(`invocation.${k}`) || k, text: `invocation.${k}`, ...(blocked ? { disabled: st('lvl.prereq') } : taken ? { disabled: st('lvl.taken') } : {}) }
        })
      }
      return d.options.map((k) => ({ value: k, label: st(`opt.${d.group}.${k}`) }))
  }
})

function toggle(v: string) {
  const list = props.modelValue.includes(v) ? props.modelValue.filter((x) => x !== v) : [...props.modelValue, v]
  if (list.length > count.value) {
    // A single choice is replaced; a full list keeps the first ones.
    if (count.value === 1) { emit('update:modelValue', [v]); return }
    return
  }
  emit('update:modelValue', list)
}
const full = computed(() => props.modelValue.length >= count.value)
const featureText = computed(() => (props.def.kind === 'pick' && !['metamagic', 'invocation'].includes(props.def.group) ? textOf(props.featureKey.split('@')[0]!) : null))
function pieces(p: string): { b: boolean; t: string }[] {
  return p.split(/(\*\*.+?\*\*)/).filter(Boolean).map((t) => (t.startsWith('**') ? { b: true, t: t.slice(2, -2) } : { b: false, t }))
}
</script>

<template>
  <fieldset class="sc">
    <legend class="sc-title">
      <span>{{ title || nameOf(featureKey.split('@')[0]!.replace(/\.languages$/, '')) }}</span>
      <small>{{ st('wiz.picked', { done: modelValue.length, n: count }) }}</small>
    </legend>
    <div v-if="featureText" class="sc-text">
      <p v-for="(para, i) in featureText.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
    </div>
    <div class="sc-opts" role="group">
      <div v-for="o in options" :key="o.value" class="sc-opt" :class="{ on: modelValue.includes(o.value), off: !!o.disabled }">
        <button type="button" class="sc-chip" :aria-pressed="modelValue.includes(o.value)"
          :disabled="!!o.disabled || (!modelValue.includes(o.value) && full && count > 1)" @click="toggle(o.value)">
          <q-icon :name="modelValue.includes(o.value) ? 'mdi-check-circle' : 'mdi-circle-outline'" />{{ o.label }}
          <small v-if="o.disabled">· {{ o.disabled }}</small>
        </button>
        <button v-if="o.text && textOf(o.text)" type="button" class="sc-info" :aria-expanded="!!open[o.value]" :aria-label="o.label" @click="open[o.value] = !open[o.value]">
          <q-icon :name="open[o.value] ? 'expand_less' : 'mdi-information-outline'" />
        </button>
        <div v-if="o.text && open[o.value] && textOf(o.text)" class="sc-otext">
          <p v-if="textOf(o.text)!.p" class="sc-pre">{{ textOf(o.text)!.p }}</p>
          <p v-for="(para, i) in textOf(o.text)!.t" :key="i"><template v-for="(pc, j) in pieces(para)" :key="j"><strong v-if="pc.b">{{ pc.t }}</strong><template v-else>{{ pc.t }}</template></template></p>
        </div>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
.sc { border: 1px solid rgba(216, 169, 59, 0.35); border-radius: 10px; padding: 8px 10px 10px; margin: 0 0 10px; }
.sc-title { display: flex; align-items: baseline; gap: 8px; padding: 0 6px; font-weight: 600; }
.sc-title small { color: var(--sd-ink-muted, #aeb9d3); font-weight: 400; }
.sc-text { font-size: 0.78rem; color: var(--sd-ink-muted, #aeb9d3); margin-bottom: 6px; }
.sc-text p, .sc-otext p { margin: 0 0 4px; }
.sc-opts { display: flex; flex-wrap: wrap; gap: 6px; }
.sc-opt { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px; }
.sc-chip { display: inline-flex; align-items: center; gap: 5px; border: 1px solid rgba(216, 169, 59, 0.4); background: transparent; color: inherit; border-radius: 999px; padding: 4px 10px; font-size: 0.8rem; cursor: pointer; }
.sc-chip small { opacity: 0.7; }
.sc-opt.on .sc-chip { background: var(--sd-gold, #d8a93b); color: #1d1206; border-color: transparent; }
.sc-chip:disabled { opacity: 0.45; cursor: default; }
.sc-info { border: 0; background: none; color: inherit; cursor: pointer; padding: 2px; opacity: 0.75; }
.sc-otext { flex-basis: 100%; font-size: 0.76rem; color: var(--sd-ink-muted, #aeb9d3); border-left: 2px solid rgba(216, 169, 59, 0.5); padding: 4px 8px; margin: 2px 0 4px; }
.sc-pre { font-style: italic; }
</style>
