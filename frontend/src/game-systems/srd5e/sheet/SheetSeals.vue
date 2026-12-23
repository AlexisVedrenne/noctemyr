<script setup lang="ts">
import { computed } from 'vue'
import { darkvisionOf, feetToMeters, passivePerception, speedFeet } from '../rules'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'
import { useSheetFormat } from './useSheetFormat'

/** Small numbers under the vitals: Proficiency Bonus, speed, Passive Perception, size, Darkvision, Concentration. */
const { s, st, tab } = injectSheet()
const { locale, numberFormat, distance } = useSheetFormat()
const speed = computed(() => distance(speedFeet(s.value)))
const darkvision = computed(() => darkvisionOf(s.value))
const sizeText = computed(() => st(`sizes.${s.value.size}`))
</script>

<template>
  <div class="p5-seals">
    <span class="p5-seal" :title="st('proficiency')"><q-icon name="mdi-star-circle" /><span class="p5-lbl">{{ st('proficiencyShort') }}</span><b class="p5-num"><Signed :v="s.proficiencyBonus" /></b></span>
    <span class="p5-seal" :title="st('speed')"><q-icon name="mdi-run-fast" /><span class="p5-lbl">{{ st('speed') }}</span><b class="p5-num">{{ speed }}</b></span>
    <span class="p5-seal" :title="st('passive')"><q-icon name="mdi-eye-outline" /><span class="p5-lbl">{{ st('passive') }}</span><b class="p5-num">{{ passivePerception(s) }}</b></span>
    <span class="p5-seal tag" :title="st('size', { size: sizeText })"><q-icon name="mdi-human-male-height" /><span class="p5-lbl">{{ st('sizeLabel') }}</span>{{ sizeText }}</span>
    <span v-if="darkvision" class="p5-seal tag" :title="st('darkvision', { n: locale === 'fr' ? numberFormat.format(feetToMeters(darkvision)) : darkvision })">
      <q-icon name="mdi-moon-waning-crescent" /><span class="p5-lbl">{{ st('darkvisionLabel') }}</span>{{ distance(darkvision) }}
    </span>
    <button v-if="s.concentration" type="button" class="p5-seal p5-conc" :class="{ check: s.concentrationDc > 0 }"
      :title="s.concentrationDc > 0 ? st('sp.concCheck', { dc: s.concentrationDc }) : st('sp.concentration')" @click="tab = 'spells'">
      <q-icon name="mdi-head-snowflake-outline" /><span class="p5-lbl">{{ st('sp.concentration') }}</span><b v-if="s.concentrationDc > 0">{{ st('sp.dcShort', { dc: s.concentrationDc }) }}</b>
    </button>
  </div>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-seals { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.p5-seal { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--seal); border: 1px solid var(--line); font-size: 0.72rem; color: var(--ink-2); }
.p5-seal .q-icon { font-size: 13px; color: var(--gold); }
.p5-seal b { font-size: 1rem; color: var(--ink); font-weight: 400; }
.p5-seal.tag { background: transparent; border-style: dashed; }
.p5-conc { cursor: pointer; border-color: var(--gold); color: var(--ink); }
.p5-conc.check { border-color: var(--crimson); color: var(--crimson); box-shadow: 0 0 0 1px var(--crimson) inset; }
.p5-conc.check b { color: var(--crimson); font-size: 0.8rem; font-weight: 700; }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-seals { flex-wrap: nowrap; gap: 4px; justify-content: space-between; }
  .p5-seal { padding: 3px 7px; gap: 4px; white-space: nowrap; }
  .p5-seal b { font-size: 0.92rem; }
}
</style>
