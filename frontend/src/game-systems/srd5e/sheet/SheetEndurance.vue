<script setup lang="ts">
import { computed } from 'vue'
import { abilityMod, feetToMeters, hitDiceLeft, signed, usesOf } from '../rules'
import { USES } from '../progression'
import { freeCastRecharge } from '../spellcasting'
import type { Srd5eFeature } from '../types'
import { injectSheet } from './sheetContext'
import { useSheetFormat } from './useSheetFormat'

/** Hit Point Dice, Exhaustion, Short and Long Rests. */
const { s, st, cls, canEdit, canRoll, patch, send } = injectSheet()
const { locale, numberFormat } = useSheetFormat()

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
/**
 * Uses of the features after a rest: a "short" one comes back on both rests; a "long" one on a Long Rest,
 * and one use on a Short Rest for those that say so (Rage, Channel Divinity, Wild Shape, Second Wind).
 */
function restUses(kind: 'short' | 'long'): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, spent] of Object.entries(s.value.featureUses)) {
    // Spells cast without a slot (keys "spell:…"): back after a Long Rest (Signature Spells: after a Short one too).
    const free = key.startsWith('spell:') ? freeCastRecharge(s.value, key) : null
    if (free) { if (kind === 'short' && free === 'long') out[key] = spent; continue }
    const u = USES[key] ? usesOf(s.value, key) : null
    if (!u || kind === 'long' || u.recharge === 'short') continue
    const left = Math.max(0, spent - (u.shortRegain ?? 0))
    if (left) out[key] = left
  }
  return out
}
/** Short Rest: Pact Magic slots, feature uses; Tireless: Exhaustion −1. */
async function shortRest() {
  const tireless = s.value.classKey === 'ranger' && s.value.level >= 10
  await patch({
    pactSlotsUsed: 0, features: rechargeFeatures(['short']), featureUses: restUses('short'), raging: false,
    ...(tireless && s.value.exhaustion > 0 ? { exhaustion: s.value.exhaustion - 1 } : {}),
  })
}
/** Long Rest: all HP and Hit Point Dice, spell slots, features; Exhaustion −1; Temporary HP end (Rules Glossary). */
async function longRest() {
  await patch({
    pvCurrent: s.value.pvMax, hpTemp: 0, hitDiceSpent: 0, deathSuccesses: 0, deathFailures: 0,
    exhaustion: Math.max(0, s.value.exhaustion - 1), spellSlotsUsed: Array(9).fill(0), pactSlotsUsed: 0,
    features: rechargeFeatures(['short', 'long']), featureUses: restUses('long'), raging: false,
    // Sleep: Concentration ends (Incapacitated).
    concentration: null, concentrationDc: 0,
    // Resourceful (Human): Heroic Inspiration whenever you finish a Long Rest.
    ...(s.value.speciesKey === 'human' ? { inspiration: true } : {}),
  })
}

/** A click on an Exhaustion notch sets that level; on the current last one, takes it back. */
function setExhaustion(level: number) {
  void patch({ exhaustion: s.value.exhaustion === level ? level - 1 : level })
}
const exhaustionSpeed = computed(() => (locale.value === 'fr' ? numberFormat.value.format(feetToMeters(5 * s.value.exhaustion)) : 5 * s.value.exhaustion))
</script>

<template>
  <section class="p5-endure">
    <div class="p5-endure-rows">
      <div class="p5-endure-row" :title="st('hitDice')">
        <span class="p5-lab p5-lbl">{{ st('hitDice') }}</span>
        <span class="p5-dice" aria-hidden="true"><i v-for="n in s.level" :key="n" :class="{ used: n > hitDiceLeft(s) }" /></span>
        <span>{{ st('hitDiceLeft', { left: hitDiceLeft(s), total: s.level, die: cls.hitDie }) }}</span>
        <button v-if="canEdit" type="button" class="p5-btn ghost small" :aria-label="st('spendHitDie')" :title="st('spendHitDie')" :disabled="!canRoll || hitDiceLeft(s) <= 0 || s.pvCurrent <= 0" @click="spendHitDie">
          <q-icon name="mdi-dice-multiple" /><span class="p5-lbl">{{ st('spend') }}</span>
        </button>
      </div>
      <div class="p5-endure-row" :title="st('exhaustion')">
        <span class="p5-lab"><q-icon name="mdi-sleep" /><span class="p5-lbl">{{ st('exhaustion') }}</span></span>
        <span class="p5-exh" role="group" :aria-label="`${st('exhaustion')} ${s.exhaustion}/6`">
          <button v-for="n in 6" :key="n" type="button" :class="{ on: n <= s.exhaustion }" :disabled="!canEdit" :aria-label="`${st('exhaustion')} ${n}`" @click="setExhaustion(n)" />
        </span>
        <span v-if="s.exhaustion >= 6" class="p5-dead">{{ st('dead') }}</span>
        <template v-else-if="s.exhaustion">
          <span class="p5-lbl">{{ st('exhaustionEffect', { d20: 2 * s.exhaustion, speed: exhaustionSpeed }) }}</span>
          <span class="p5-ico-n">{{ st('exhaustionShort', { d20: 2 * s.exhaustion, speed: exhaustionSpeed }) }}</span>
        </template>
        <span v-else class="p5-faint">{{ st('exhaustionNone') }}</span>
      </div>
    </div>
    <div v-if="canEdit" class="p5-rests">
      <button type="button" class="p5-btn small" :aria-label="st('shortRest')" :disabled="s.pvCurrent <= 0" @click="shortRest">
        <q-icon name="mdi-campfire" /><span class="p5-lbl">{{ st('shortRest') }}</span><q-tooltip>{{ st('shortRest') }} — {{ st('shortRestTip') }}</q-tooltip>
      </button>
      <button type="button" class="p5-btn small" :aria-label="st('longRest')" :disabled="s.pvCurrent <= 0" @click="longRest">
        <q-icon name="mdi-weather-night" /><span class="p5-lbl">{{ st('longRest') }}</span><q-tooltip>{{ st('longRest') }} — {{ st('longRestTip') }}</q-tooltip>
      </button>
    </div>
  </section>
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-endure { display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; align-items: center; margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; }
.p5-endure-rows { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.p5-endure-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.74rem; color: var(--ink-2); }
.p5-lab { min-width: 78px; font-weight: 600; color: var(--ink); display: inline-flex; align-items: center; gap: 5px; }
.p5-lab .q-icon { color: var(--ink-2); font-size: 14px; }
.p5-dice { display: inline-flex; flex-wrap: wrap; gap: 3px; max-width: 200px; }
.p5-dice i { width: 14px; height: 14px; background: var(--ink-2); clip-path: polygon(50% 0, 100% 38%, 82% 100%, 18% 100%, 0 38%); }
.p5-dice i.used { background: var(--line); }
.p5-exh { display: inline-flex; align-items: center; gap: 3px; }
.p5-exh button { width: 16px; height: 9px; padding: 0; border-radius: 2px; border: 1px solid var(--ink-3); background: transparent; }
.p5-exh button:not(:disabled) { cursor: pointer; }
.p5-exh button:last-child { width: 11px; height: 11px; border-radius: 50%; }
.p5-exh button.on { background: var(--bad); border-color: var(--bad); }
.p5-rests { display: flex; flex-direction: column; gap: 5px; }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-endure { padding: 6px 8px; gap: 6px; }
  .p5-lab { min-width: 0; }
  .p5-endure-row { gap: 6px; }
  .p5-rests { gap: 4px; }
  .p5-rests .p5-btn { padding: 6px 8px; }
}
@media (pointer: coarse) {
  @container sheet (max-width: 420px) {
    .p5-exh button { width: 22px; height: 14px; }
  }
}
</style>
