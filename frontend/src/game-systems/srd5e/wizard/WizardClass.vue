<script setup lang="ts">
import { CLASSES, CLASS_KEYS, type ClassKey } from '../data'
import { CLASS_ICONS } from '../sheet/classIcons'
import { injectWizard } from './wizardContext'

/** Step 1: the class. `filled` = the sheet already holds a character, replaced at the end. */
defineProps<{ filled: boolean }>()
const { st, d } = injectWizard()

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
</script>

<template>
  <p v-if="filled" class="p5w-warn"><q-icon name="mdi-alert-outline" />{{ st('wiz.replaceWarn') }}</p>
  <div class="p5w-grid">
    <button v-for="k in CLASS_KEYS" :key="k" type="button" class="p5w-card" :class="{ on: d.classKey === k }" :aria-pressed="d.classKey === k" @click="pickClass(k)">
      <span class="p5w-card-head"><q-icon :name="CLASS_ICONS[k]" /><b>{{ st(`classes.${k}`) }}</b></span>
      <small class="p5w-primary">{{ st('wiz.primary') }} : {{ st(`wiz.primaryOf.${k}`) }}</small>
      <small v-for="line in classInfo(k)" :key="line">{{ line }}</small>
    </button>
  </div>
</template>

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-card .p5w-primary { color: var(--sd-ink, #e8ecf5); }
</style>
