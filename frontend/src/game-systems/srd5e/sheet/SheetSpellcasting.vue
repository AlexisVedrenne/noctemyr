<script setup lang="ts">
import { computed } from 'vue'
import { armorUntrained, pactSlots, spellAbility, spellAttack, spellDc, spellSlots, spellsBlocked } from '../rules'
import { grantedSpells } from '../spellcasting'
import Srd5eSpells from '../Srd5eSpells.vue'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'

/** Casting numbers, spell slots, Pact Magic, then the spells themselves. */
const { s, st, tab, canEdit, canRoll, patch, send, say, rollD20 } = injectSheet()
const rollSpellAttack = (e: MouseEvent) => rollD20(e, spellAttack(s.value) ?? 0, st('roll.spellAttack'))

const slots = computed(() => spellSlots(s.value))
const pact = computed(() => pactSlots(s.value))
function toggleSlot(levelIndex: number, pip: number) {
  const used = [...s.value.spellSlotsUsed]
  // Clicking a used pip frees it, a free one spends it (pips fill from the left).
  used[levelIndex] = pip < (used[levelIndex] ?? 0) ? pip : pip + 1
  void patch({ spellSlotsUsed: used })
}
const togglePact = (pip: number) => patch({ pactSlotsUsed: pip < s.value.pactSlotsUsed ? pip : pip + 1 })
</script>

<template>
  <p v-if="!spellAbility(s) && !grantedSpells(s).length" class="p5-faint">{{ st('notCaster') }}</p>
  <p v-if="spellsBlocked(s) && (spellAbility(s) || grantedSpells(s).length)" class="p5-warn-line"><q-icon name="mdi-alert-outline" />{{ armorUntrained(s) ? st('noSpellsArmor') : st('noSpellsRage') }}</p>
  <template v-else-if="spellAbility(s)">
    <div class="p5-spellstats">
      <div class="p5-sstat" :title="st('spellAbility')"><b class="p5-num">{{ st(`abbr.${spellAbility(s)}`) }}</b><span class="p5-cap">{{ st('spellAbilityShort') }}</span></div>
      <div class="p5-sstat dnd-spell-dc" :title="st('spellDc')"><b class="p5-num">{{ spellDc(s) }}</b><span class="p5-cap">{{ st('spellDcShort') }}</span></div>
      <button type="button" class="p5-sstat" :disabled="!canRoll || armorUntrained(s)" :aria-label="st('spellAttack')" @click="rollSpellAttack">
        <b class="p5-num"><Signed :v="spellAttack(s) ?? 0" /></b><span class="p5-cap">{{ st('spellAttack') }}</span>
      </button>
    </div>
    <div class="p5-slots">
      <div v-for="(count, i) in slots" :key="i" class="p5-slot dnd-slot-row">
        <span class="p5-slot-lv">{{ st('slotLevel', { n: i + 1 }) }}</span>
        <span class="p5-gems">
          <button v-for="p in count" :key="p" type="button" :class="{ used: p <= (s.spellSlotsUsed[i] ?? 0) }" :disabled="!canEdit"
            :aria-label="p <= (s.spellSlotsUsed[i] ?? 0) ? st('slotFree', { n: i + 1 }) : st('slotUse', { n: i + 1 })" @click="toggleSlot(i, p - 1)" />
        </span>
        <small>{{ count - Math.min(count, s.spellSlotsUsed[i] ?? 0) }} / {{ count }}</small>
      </div>
      <div v-if="pact" class="p5-slot dnd-slot-row" :title="st('pactRecharge')">
        <span class="p5-slot-lv">{{ st('pactMagic') }}</span>
        <span class="p5-gems pact">
          <button v-for="p in pact.count" :key="p" type="button" :class="{ used: p <= s.pactSlotsUsed }" :disabled="!canEdit"
            :aria-label="p <= s.pactSlotsUsed ? st('slotFree', { n: pact.level }) : st('slotUse', { n: pact.level })" @click="togglePact(p - 1)" />
        </span>
        <small>{{ st('slotLevel', { n: pact.level }) }}</small>
      </div>
    </div>
    <p v-if="pact" class="p5-faint">{{ st('pactRecharge') }}</p>
  </template>
  <Srd5eSpells v-if="tab === 'spells' && !spellsBlocked(s)" :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" :roll-d20="rollD20" :say="say" />
</template>

<style scoped src="./sheet.css"></style>

<style scoped>
.p5-slot-lv { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
.p5-warn-line { display: flex; align-items: flex-start; gap: 5px; font-size: 0.74rem; color: var(--bad); }
.p5-warn-line { margin: 0 0 10px; }
.p5-spellstats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
.p5-sstat { text-align: center; padding: 10px 4px 8px; border-radius: 12px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-sstat b { display: block; font-size: 1.7rem; font-weight: 400; line-height: 1; margin-bottom: 3px; }
button.p5-sstat:not(:disabled) { cursor: pointer; }
button.p5-sstat:not(:disabled):hover { border-color: var(--gold); }
.p5-slots { display: flex; flex-direction: column; gap: 6px; }
.p5-slot { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 10px; background: var(--paper-2); border: 1px solid var(--line); }
.p5-slot-lv { font-size: 1rem; min-width: 60px; }
.p5-gems { display: inline-flex; flex-wrap: wrap; gap: 7px; }
.p5-gems button { width: 16px; height: 16px; padding: 0; border: 0; transform: rotate(45deg); border-radius: 3px; background: radial-gradient(circle at 30% 30%, #ffb3d1, #7d2a8c 70%); box-shadow: 0 0 6px rgba(160, 60, 180, 0.6); }
.p5-gems.pact button { background: radial-gradient(circle at 30% 30%, #b3ffe4, #1f7a5c 70%); box-shadow: 0 0 6px rgba(40, 160, 120, 0.6); }
.p5-gems button:not(:disabled) { cursor: pointer; }
.p5-gems button.used { background: transparent; border: 1.5px solid var(--ink-3); box-shadow: none; }
.p5-slot small { margin-left: auto; color: var(--ink-3); font-size: 0.68rem; white-space: nowrap; }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-spellstats { gap: 6px; }
  .p5-sstat b { font-size: 1.35rem; }
}
@media (pointer: coarse) {
  @container sheet (max-width: 420px) {
    .p5-gems button { width: 20px; height: 20px; }
  }
}
</style>
