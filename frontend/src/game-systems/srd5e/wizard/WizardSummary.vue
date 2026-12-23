<script setup lang="ts">
import { computed } from 'vue'
import { ABILITIES, CLASSES } from '../data'
import { BACKGROUND_FEAT, type FeatKey } from '../progression'
import { computeAc, modOf, pvMaxOf, signed } from '../rules'
import { injectWizard } from './wizardContext'

/** Step 6: the character as it will be created, and what is still missing. */
defineProps<{ missing: string[] }>()
const { st, nameOf, d, finalScores, level1Choices, proficientNow, feats, chosenGear, gearLabel, armorKey, shield, featName } = injectWizard()

const preview = computed(() => {
  if (!d.classKey || !d.speciesKey || !d.backgroundKey) return null
  const p = { classKey: d.classKey, level: 1, subclass: true, abilities: finalScores.value, backgroundKey: d.backgroundKey, feats: feats.value }
  return {
    hp: pvMaxOf({ ...p, speciesKey: d.speciesKey, hpMethod: 'fixed', hpRolls: [], hpMaxBonus: 0 }),
    ac: computeAc({ ...p, armorKey: armorKey.value, shield: shield.value, acMode: 'unarmored', acManual: 10, acBonus: 0 }),
    init: modOf(finalScores.value.dex) + ([BACKGROUND_FEAT[d.backgroundKey], ...feats.value.map((f) => f.key)].includes('alert') ? 2 : 0),
  }
})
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
  <p v-if="missing.length" class="p5w-warn"><q-icon name="mdi-alert-outline" />{{ st('wiz.missing', { list: missing.join(', ') }) }}</p>
</template>

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-sum-top { display: flex; gap: 12px; margin-bottom: 10px; }
.p5w-sum-top span { display: flex; flex-direction: column; align-items: center; min-width: 90px; padding: 8px; border: 1px solid var(--sd-gold-line, rgba(216, 169, 59, 0.5)); border-radius: 12px; font-size: 0.7rem; color: var(--sd-ink-muted, #aeb9d3); }
.p5w-sum-top b { font-size: 1.6rem; color: var(--sd-ink, #e8ecf5); }
.p5w-sum { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; margin: 0; font-size: 0.84rem; }
.p5w-sum dt { color: var(--sd-ink-muted, #aeb9d3); }
.p5w-sum dd { margin: 0; }
.p5w-line { display: block; }
</style>
