<script setup lang="ts">
import { computed } from 'vue'
import { BACKGROUND_FEAT, FEATS, type FeatData, type FeatKey } from '../progression'
import Srd5eChoice from '../Srd5eChoice.vue'
import { injectWizard } from './wizardContext'

/** Step 4: skills of the class, choices of the species and of level 1. */
const {
  st, nameOf, textOf, d, classSkillDef, bgSkills, level1Choices, hasStyle, speciesChoiceList, proficientNow, proficientExcept, setChoice, featName,
} = injectWizard()
const originFeats = computed(() => (Object.keys(FEATS) as FeatKey[]).filter((k) => FEATS[k].cat === 'origin'))
</script>

<template>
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

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-feat { border: 1px solid rgba(216, 169, 59, 0.35); border-radius: 10px; padding: 8px 10px; }
.p5w-feat legend { padding: 0 6px; font-weight: 600; }
</style>
