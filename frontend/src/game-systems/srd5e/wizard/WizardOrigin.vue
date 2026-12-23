<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { BACKGROUNDS, BACKGROUND_KEYS, SPECIES, SPECIES_KEYS, type BackgroundKey, type SpeciesKey } from '../data'
import { DRAGON_DAMAGE, type ChoiceDef } from '../progression'
import Srd5eChoice from '../Srd5eChoice.vue'
import { injectWizard } from './wizardContext'

/** Step 2: background, species and its option, size, languages. */
const { st, nameOf, d, speciesOptions } = injectWizard()
const { locale } = useI18n()

function pickSpecies(k: SpeciesKey) {
  if (d.speciesKey === k) return
  d.speciesKey = k
  d.speciesOption = null
  d.size = SPECIES[k].sizes[0]
  d.versatile = null
  d.choices = Object.fromEntries(Object.entries(d.choices).filter(([key]) => !key.startsWith('trait.')))
}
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
</script>

<template>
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

<style scoped src="./wizard.css"></style>

<style scoped>
.p5w-sub h4 { margin: 10px 0 6px; font-size: 0.85rem; }
.p5w-grid--4 { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); }
.p5w-traits { font-style: italic; }
</style>
