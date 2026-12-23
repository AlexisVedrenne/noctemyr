<script setup lang="ts">
import { computed, ref } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import { concentrationDc } from '../spellcasting'
import type { Srd5eSheet } from '../types'
import { injectSheet } from './sheetContext'

/** Hit Points: bar, Temporary HP, maximum, damage and healing; Death Saving Throws at 0 HP. */
const { s, st, cls, canEdit, canRoll, patch, announce, rollD20 } = injectSheet()

const hpAmount = ref<number | null>(null)
/** Damage: Temporary HP first, a Death Saving Throw failure at 0 HP (same rule as the server's combat). */
async function applyDamage() {
  const amount = Math.max(0, Math.round(hpAmount.value ?? 0))
  if (!amount) return
  const v = s.value
  const absorbed = Math.min(v.hpTemp, amount)
  const rest = amount - absorbed
  const fields: Partial<Record<keyof Srd5eSheet, unknown>> = { hpTemp: v.hpTemp - absorbed, pvCurrent: Math.max(0, v.pvCurrent - rest) }
  if (rest > 0 && v.pvCurrent === 0) fields.deathFailures = rest >= v.pvMax ? 3 : Math.min(3, v.deathFailures + 1)
  else if (rest > 0 && rest - v.pvCurrent >= v.pvMax) fields.deathFailures = 3
  // Concentration: a Constitution save after damage (DC 10 or half the damage, the highest pending), lost at 0 HP.
  if (v.concentration && amount > 0) {
    if (v.pvCurrent - rest <= 0) { fields.concentration = null; fields.concentrationDc = 0 }
    else fields.concentrationDc = Math.max(v.concentrationDc, concentrationDc(amount))
  }
  hpAmount.value = null
  await patch(fields)
}
async function applyHeal() {
  const amount = Math.max(0, Math.round(hpAmount.value ?? 0))
  if (!amount) return
  hpAmount.value = null
  await patch({ pvCurrent: Math.min(s.value.pvMax, s.value.pvCurrent + amount) })
}
const hpPercent = computed(() => (s.value.pvMax > 0 ? Math.min(100, (s.value.pvCurrent / s.value.pvMax) * 100) : 0))
/** Temporary HP drawn at the end of the bar, as a share of the maximum. */
const tempPercent = computed(() => (s.value.pvMax > 0 ? Math.min(30, (s.value.hpTemp / s.value.pvMax) * 100) : 0))
const isDead = computed(() => s.value.deathFailures >= 3 || s.value.exhaustion >= 6)
const isStable = computed(() => s.value.pvCurrent === 0 && s.value.deathSuccesses >= 3 && !isDead.value)
const fixedGain = computed(() => cls.value.hitDie / 2 + 1)

function setHpRoll(index: number, value: number) {
  const rolls = [...s.value.hpRolls]
  while (rolls.length <= index) rolls.push(fixedGain.value)
  rolls[index] = value
  void patch({ hpRolls: rolls })
}

/** Death Saving Throw: 10+ success, 1 = two failures, 20 = 1 HP back (Playing the Game, "Death Saving Throws"). */
async function rollDeathSave(e: Event) {
  const msg = await rollD20(e as MouseEvent, 0, st('roll.death'))
  if (msg?.diceTotal == null) return
  const die = keptD20(msg)
  const v = s.value
  let text: string
  if (die === 20) {
    await patch({ pvCurrent: 1 })
    text = st('chat.deathNat20')
  } else {
    let successes = v.deathSuccesses
    let failures = v.deathFailures
    if (die === 1) failures = Math.min(3, failures + 2)
    else if (msg.diceTotal >= 10) successes = Math.min(3, successes + 1)
    else failures = Math.min(3, failures + 1)
    await patch({ deathSuccesses: successes, deathFailures: failures })
    text = failures >= 3 ? st('chat.deathDead')
      : successes >= 3 ? st('chat.deathStable')
      : die === 1 ? st('chat.deathNat1', { n: failures })
      : successes > v.deathSuccesses ? st('chat.deathSuccess', { n: successes })
      : st('chat.deathFailure', { n: failures })
  }
  await announce(text)
}
</script>

<template>
  <div class="p5-hp" role="group" :aria-label="st('hp')">
    <div class="p5-hp-top">
      <span class="p5-cap p5-hp-cap" :title="st('hp')"><q-icon name="mdi-heart" class="p5-heart" /><span class="p5-lbl p5-hp-long">{{ st('hp') }}</span><span class="p5-lbl p5-hp-short">{{ st('hpShort') }}</span></span>
      <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-temp" :class="{ empty: !s.hpTemp }" :aria-label="`${st('hpTemp')} ${s.hpTemp}`">
        <q-icon name="mdi-shield" />+{{ s.hpTemp }}<span class="p5-lbl">&nbsp;{{ st('hpTempShort') }}</span>
        <q-tooltip>{{ st('hpTempTip') }}</q-tooltip>
        <q-popup-edit v-if="canEdit" :model-value="s.hpTemp" v-slot="scope" @save="(v: unknown) => patch({ hpTemp: Math.max(0, Math.round(Number(v) || 0)) })">
          <q-input v-model.number="scope.value" type="number" min="0" dense autofocus outlined dark :label="st('hpTemp')" @keyup.enter="scope.set" />
        </q-popup-edit>
      </component>
      <span class="p5-hp-val p5-num">
        {{ s.pvCurrent }}<small> / <component :is="canEdit ? 'button' : 'span'" :type="canEdit ? 'button' : undefined" class="p5-hp-max" :aria-label="st('hpMax')">{{ s.pvMax }}
          <q-menu v-if="canEdit" class="sg-pop dnd-pop">
            <div class="dnd-pop-body">
              <small class="dnd-hint">{{ st('hpFormula', { die: cls.hitDie, gain: fixedGain }) }}<template v-if="s.speciesKey === 'dwarf'"> · {{ st('hpDwarf', { n: s.level }) }}</template></small>
              <q-btn-toggle :model-value="s.hpMethod" no-caps dense unelevated toggle-color="primary" :options="[{ value: 'fixed', label: st('hpFixed', { n: fixedGain }) }, { value: 'rolled', label: st('hpRolled') }]" @update:model-value="patch({ hpMethod: $event })" />
              <div v-if="s.hpMethod === 'rolled' && s.level > 1" class="dnd-rolls">
                <q-input v-for="l in s.level - 1" :key="l" :model-value="s.hpRolls[l - 1] ?? fixedGain" type="number" min="1" :max="cls.hitDie" dense outlined dark :label="st('hpRollLevel', { n: l + 1 })" @change="setHpRoll(l - 1, Number($event))" />
              </div>
              <q-input :model-value="s.hpMaxBonus" type="number" dense outlined dark :label="st('hpMaxBonus')" @change="patch({ hpMaxBonus: Number($event) })" />
            </div>
          </q-menu>
        </component></small>
      </span>
    </div>
    <div class="p5-hp-bar" aria-hidden="true">
      <i :style="{ width: `${hpPercent}%` }" />
      <em v-if="s.hpTemp" :style="{ width: `${tempPercent}%` }" />
    </div>
    <div v-if="canEdit && s.pvCurrent > 0" class="p5-hp-act">
      <input v-model.number="hpAmount" type="number" min="0" placeholder="0" :aria-label="st('hpAmount')" @keyup.enter="applyDamage">
      <button type="button" class="p5-btn dmg" :aria-label="st('damage')" :title="st('damage')" :disabled="!hpAmount" @click="applyDamage"><q-icon name="mdi-sword" /><span class="p5-lbl">{{ st('damage') }}</span></button>
      <button type="button" class="p5-btn heal" :aria-label="st('heal')" :title="st('heal')" :disabled="!hpAmount" @click="applyHeal"><q-icon name="mdi-heart" /><span class="p5-lbl">{{ st('heal') }}</span></button>
    </div>

    <!-- Death Saving Throws, at 0 HP -->
    <div v-if="s.pvCurrent === 0" class="p5-death" role="group" :aria-label="st('deathSaves')">
      <q-icon name="mdi-skull" class="p5-skull" />
      <div class="p5-death-col" :title="st('deathSuccesses')">
        <span class="p5-lbl">{{ st('deathSuccesses') }}</span><q-icon name="mdi-check-bold" class="p5-ico-n ok" />
        <span class="p5-pips ok" :aria-label="`${st('deathSuccesses')} ${s.deathSuccesses}/3`"><i v-for="n in 3" :key="n" :class="{ on: n <= s.deathSuccesses }" /></span>
      </div>
      <div class="p5-death-col" :title="st('deathFailures')">
        <span class="p5-lbl">{{ st('deathFailures') }}</span><q-icon name="mdi-close-thick" class="p5-ico-n ko" />
        <span class="p5-pips ko" :aria-label="`${st('deathFailures')} ${s.deathFailures}/3`"><i v-for="n in 3" :key="n" :class="{ on: n <= s.deathFailures }" /></span>
      </div>
      <b v-if="isDead" class="p5-dead">{{ st('dead') }}</b>
      <b v-else-if="isStable" class="p5-stable">{{ st('stable') }}</b>
      <button v-else-if="canEdit && canRoll" type="button" class="p5-btn p5-death-roll" :title="st('deathSaves')" @click="rollDeathSave">
        <q-icon name="mdi-dice-d20" />{{ st('deathRoll') }}
      </button>
      <div v-if="canEdit" class="p5-death-heal">
        <input v-model.number="hpAmount" type="number" min="0" placeholder="0" :aria-label="st('hpAmount')" @keyup.enter="applyHeal">
        <button type="button" class="p5-btn heal" :aria-label="st('heal')" :title="st('heal')" :disabled="!hpAmount" @click="applyHeal"><q-icon name="mdi-heart" /></button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./forms.css"></style>

<style scoped>
.dnd-rolls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.p5-hp { background: var(--paper-2); border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px 9px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3); min-width: 0; }
.p5-hp-top { display: flex; align-items: center; gap: 6px; }
.p5-hp-cap { flex: 1; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.p5-hp-long { display: none; }
@container sheet (min-width: 640px) {
  .p5-hp-long { display: inline; }
  .p5-hp-short { display: none; }
}
.p5-heart { color: #c8372c; font-size: 14px; }
.p5-hp-val { font-size: 1.9rem; line-height: 1; white-space: nowrap; }
.p5-hp-val small { font-size: 1rem; color: var(--ink-2); }
.p5-hp-max { border: 0; background: none; padding: 0; font: inherit; color: inherit; }
button.p5-hp-max { cursor: pointer; text-decoration: underline dotted var(--ink-3); }
.p5-temp { display: inline-flex; align-items: center; gap: 2px; font: 600 0.74rem Inter, sans-serif; color: var(--temp); padding: 1px 7px; border: 1px solid currentColor; border-radius: 999px; background: none; white-space: nowrap; }
button.p5-temp { cursor: pointer; }
.p5-temp .q-icon { font-size: 11px; }
.p5-temp.empty { opacity: 0.5; border-style: dashed; }
span.p5-temp.empty { display: none; }
.p5-hp-bar { position: relative; height: 12px; margin: 7px 0 8px; border-radius: 6px; background: rgba(60, 30, 10, 0.22); overflow: hidden; box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35); }
.p5-hp-bar i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(180deg, #c8372c, #8e1f1f); border-radius: 6px; transition: width 0.35s; }
.p5-hp-bar i::after { content: ''; position: absolute; inset: 1px 2px auto; height: 3px; border-radius: 3px; background: rgba(255, 255, 255, 0.35); }
.p5-hp-bar em { position: absolute; top: 0; bottom: 0; right: 0; background: repeating-linear-gradient(135deg, var(--temp) 0 4px, color-mix(in srgb, var(--temp) 70%, white) 4px 8px); }
.p5-hp-act, .p5-death-heal { display: flex; gap: 6px; align-items: center; }
.p5-hp-act input, .p5-death-heal input { width: 64px; min-width: 0; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--seal); color: var(--ink); font: 600 0.9rem Inter, sans-serif; text-align: center; }
.p5-death { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 10px; border-radius: 10px; background: linear-gradient(180deg, rgba(40, 10, 10, 0.88), rgba(20, 5, 5, 0.92)); color: #f5e6d3; }
.p5-skull { font-size: 28px; color: #e9d7bd; }
.p5-death-col { display: flex; flex-direction: column; gap: 3px; font-size: 0.64rem; text-transform: uppercase; letter-spacing: 0.06em; color: #d8c3a5; }
.p5-pips { display: inline-flex; gap: 5px; }
.p5-pips i { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #8a7358; }
.p5-pips.ok i.on { background: #6fd38a; border-color: #6fd38a; box-shadow: 0 0 6px #6fd38a; }
.p5-pips.ko i.on { background: #ff6b5b; border-color: #ff6b5b; box-shadow: 0 0 6px #ff6b5b; }
.p5-death .ok { color: #6fd38a; }
.p5-death .ko { color: #ff6b5b; }
.p5-death-roll { margin-left: auto; background: #d8a93b; color: #2a1a05; border: 0; font-weight: 600; }
.p5-death-heal { flex-basis: 100%; }
.p5-death-heal input { flex: 1; background: rgba(255, 255, 255, 0.92); }
.p5-death .p5-dead { color: #ff6b5b; margin-left: auto; }
.p5-stable { color: #6fd38a; margin-left: auto; }
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5-hp { padding: 6px 7px 7px; border-radius: 10px; }
  .p5-hp-val { font-size: 1.45rem; }
  .p5-hp-val small { font-size: 0.85rem; }
  .p5-temp { padding: 0 5px; }
  .p5-hp-bar { height: 9px; margin: 5px 0 6px; }
  .p5-hp-act { gap: 4px; }
  .p5-hp-act input { width: 0; flex: 1; padding: 4px; }
  .p5-hp-act .p5-btn { padding: 5px 9px; }
  .p5-death { padding: 6px 8px; gap: 8px; }
  .p5-skull { font-size: 22px; }
  .p5-death-col { flex-direction: row; align-items: center; gap: 4px; }
  .p5-death-roll { margin-left: 0; width: 100%; justify-content: center; }
}
@media (prefers-reduced-motion: reduce) {
  .p5-hp-bar i { transition: none; }
}
.p5.still .p5-hp-bar i { transition: none; }
</style>
