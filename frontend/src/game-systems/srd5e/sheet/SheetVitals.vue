<script setup lang="ts">
import { initiativeAdvantage, signed, testDisadvantage } from '../rules'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'
import SheetArmorClass from './SheetArmorClass.vue'
import SheetHitPoints from './SheetHitPoints.vue'

/** AC, Hit Points, initiative. */
const { s, st, canRoll, rollD20, advTitle, disTitle } = injectSheet()
// The Exhaustion penalty is already in the stored initiative: roll it without taking it off twice. Initiative is a Dexterity check.
const rollInitiative = (e: MouseEvent) =>
  rollD20(e, s.value.initiative + 2 * s.value.exhaustion, st('roll.initiative'), testDisadvantage(s.value, 'dex'), initiativeAdvantage(s.value))
</script>

<template>
  <section class="p5-vitals">
    <SheetArmorClass />
    <SheetHitPoints />
    <button type="button" class="p5-init" :disabled="!canRoll" :aria-label="`${st('initiative')} ${signed(s.initiative)}`" @click="rollInitiative">
      <svg viewBox="0 0 84 84" aria-hidden="true"><path d="M42 3 L79 24 V60 L42 81 L5 60 V24 Z" class="p5-seal-shape" stroke-width="2.5" /></svg>
      <span class="p5-in"><span class="p5-big p5-num"><Signed :v="s.initiative" /></span><span class="p5-cap">{{ st('initiative') }}</span></span>
      <span v-if="testDisadvantage(s, 'dex').length" class="p5-dis p5-dis--corner" :title="disTitle(testDisadvantage(s, 'dex'))">▼</span>
      <span v-else-if="initiativeAdvantage(s).length" class="p5-adv p5-dis--corner" :title="advTitle(initiativeAdvantage(s))">▲</span>
    </button>
  </section>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-vitals { display: grid; grid-template-columns: 92px 1fr 92px; gap: 10px; align-items: stretch; margin-top: 10px; }
.p5-init { position: relative; display: grid; place-items: center; border: 0; background: none; padding: 0; min-height: 96px; }
.p5-init:not(:disabled) { cursor: pointer; }
.p5-init svg { position: absolute; inset: 4px; width: calc(100% - 8px); height: calc(100% - 8px); }
.p5-init:not(:disabled):hover .p5-seal-shape { stroke: var(--crimson); }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-vitals { grid-template-columns: 62px 1fr 62px; gap: 6px; }
  .p5-init { min-height: 64px; height: 64px; align-self: center; }
}
</style>
