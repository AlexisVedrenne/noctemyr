<script setup lang="ts">
import { computed } from 'vue'
import { WEAPONS, type WeaponKey, type WeaponProperty } from '../data'
import { masteryActive, masteryAllowed, signed, sneakWeapon, weaponAttack, weaponDisadvantage, weaponProficient } from '../rules'
import { sneakDice } from '../progression'
import { useSrdTexts } from '../texts'
import type { Srd5eWeapon } from '../types'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'
import { useWeaponRolls } from './useWeaponRolls'
import { useWeaponTexts } from './useWeaponTexts'

/** One weapon: properties, mastery, attack and damage rolls, magic bonus. */
const props = defineProps<{ weapon: Srd5eWeapon }>()
const w = computed(() => props.weapon)

const { s, st, canEdit, canRoll, patch, critReady, disTitle } = injectSheet()
const { nameOf } = useSrdTexts()
const { weaponProps, weaponMeta, weaponLabel, masteryMax, masteryTip, masteryValue } = useWeaponTexts()
const { rollWeaponAttack, rollWeaponDamage, weaponDamageText, rollSneak } = useWeaponRolls()

const removeWeapon = (id: string) => patch({ weapons: s.value.weapons.filter((w) => w.id !== id) })
const setMagic = (id: string, magic: number) => patch({ weapons: s.value.weapons.map((w) => (w.id === id ? { ...w, magic } : w)) })
const weaponHas = (k: WeaponKey, p: WeaponProperty) => (WEAPONS[k].props as readonly WeaponProperty[]).includes(p)
function toggleMastery(k: WeaponKey) {
  const list = s.value.masteries.includes(k) ? s.value.masteries.filter((x) => x !== k) : [...s.value.masteries, k]
  if (list.length > masteryMax.value) return
  void patch({ masteries: list })
}
</script>

<template>
  <div class="p5-atk p5-weapon dnd-weapon">
    <span class="p5-atk-ico"><q-icon :name="WEAPONS[w.key].ranged ? 'mdi-bow-arrow' : 'mdi-sword'" /></span>
    <div class="p5-weapon-main">
      <span class="p5-atk-name">{{ weaponLabel(w) }}<b v-if="w.qty > 1" class="p5-qty">× {{ w.qty }}</b><small>{{ weaponMeta(w.key) }}</small></span>
      <div class="p5-props">
        <span v-for="pr in weaponProps(w.key)" :key="pr.key" class="p5-prop" tabindex="0">
          {{ pr.label }}<q-tooltip max-width="320px">{{ st(`propsInfo.${pr.key}`) }}<template v-if="pr.key === 'ammunition' || pr.key === 'thrown'"> {{ st('range') }}</template></q-tooltip>
        </span>
        <span v-if="!weaponProficient(s, w.key)" class="p5-prop p5-prop--warn" tabindex="0">{{ st('profNone') }}<q-tooltip>{{ st('notProficient') }}</q-tooltip></span>
        <component :is="canEdit && masteryMax ? 'button' : 'span'" v-if="masteryMax || masteryActive(s, w.key)" :type="canEdit && masteryMax ? 'button' : undefined"
          class="p5-mastery" :class="{ on: masteryActive(s, w.key), off: !masteryAllowed(s, w.key) }"
          :disabled="canEdit && masteryMax ? (!masteryAllowed(s, w.key) || (!s.masteries.includes(w.key) && s.masteries.length >= masteryMax)) : undefined"
          :aria-pressed="canEdit && masteryMax ? masteryActive(s, w.key) : undefined" @click="canEdit && masteryMax ? toggleMastery(w.key) : undefined">
          <q-icon :name="masteryActive(s, w.key) ? 'mdi-star-four-points' : 'mdi-star-four-points-outline'" />{{ st(`masteries.${WEAPONS[w.key].mastery}`) }}
          <template v-if="masteryActive(s, w.key) && masteryValue(w)"> · {{ masteryValue(w) }}</template>
          <q-tooltip max-width="340px">{{ masteryActive(s, w.key) ? st('masteryOn') : st('masteryOff') }} — {{ masteryTip(w) }}</q-tooltip>
        </component>
      </div>
    </div>
    <div class="p5-weapon-rolls">
      <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(weaponAttack(s, w.key, w.magic)) })" :data-shortcut="`weapon.${w.id}.hit`" @click="rollWeaponAttack($event, w)">
        <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="weaponAttack(s, w.key, w.magic)" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
        <span v-if="weaponDisadvantage(s, w.key).length" class="p5-dis p5-dis--corner" :title="disTitle(weaponDisadvantage(s, w.key))">▼</span>
      </button>
      <button type="button" class="p5-roll" :class="{ crit: critReady[w.id] }" :disabled="!canRoll" :aria-label="st('damageRoll', { formula: weaponDamageText(w, 'one') })" :data-shortcut="`weapon.${w.id}.one`" @click="rollWeaponDamage(w, 'one')">
        <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ weaponDamageText(w, 'one') }}</b>
        <span class="p5-roll-cap">{{ critReady[w.id] ? st('critShort') : st('damage') }}</span>
        <q-tooltip v-if="critReady[w.id]">{{ st('critReady') }}</q-tooltip>
      </button>
      <button v-if="WEAPONS[w.key].versatile" type="button" class="p5-roll" :class="{ crit: critReady[w.id] }" :disabled="!canRoll" :aria-label="`${st('twoHands')} ${weaponDamageText(w, 'two')}`" :data-shortcut="`weapon.${w.id}.two`" @click="rollWeaponDamage(w, 'two')">
        <b class="p5-num">{{ weaponDamageText(w, 'two') }}</b><span class="p5-roll-cap">{{ st('twoHands') }}</span>
      </button>
      <button v-if="weaponHas(w.key, 'light')" type="button" class="p5-roll" :disabled="!canRoll" :aria-label="`${st('offhand')} ${weaponDamageText(w, 'offhand')}`" :data-shortcut="`weapon.${w.id}.offhand`" @click="rollWeaponDamage(w, 'offhand')">
        <b class="p5-num">{{ weaponDamageText(w, 'offhand') }}</b><span class="p5-roll-cap">{{ st('offhand') }}</span>
        <q-tooltip max-width="300px">{{ st('offhandTip') }}</q-tooltip>
      </button>
      <button v-if="sneakWeapon(s, w.key)" type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('ft.sneak', { n: sneakDice(s.level) })" :data-shortcut="`weapon.${w.id}.sneak`" @click="rollSneak(w)">
        <b class="p5-num">{{ sneakDice(s.level) * (critReady[w.id] ? 2 : 1) }}d6</b><span class="p5-roll-cap">{{ nameOf('rogue.sneakAttack') }}</span>
      </button>
    </div>
    <span v-if="canEdit" class="p5-atk-edit">
      <q-btn flat round dense size="xs" icon="mdi-auto-fix" :aria-label="`${st('magicBonus')} — ${weaponLabel(w)}`">
        <q-menu class="sg-pop dnd-pop">
          <q-list dense>
            <q-item v-for="n in 4" :key="n" v-close-popup clickable :active="w.magic === n - 1" @click="setMagic(w.id, n - 1)">
              <q-item-section>{{ n === 1 ? st('magicNone') : `+${n - 1}` }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
        <q-tooltip>{{ st('magicBonus') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: weaponLabel(w) })" @click="removeWeapon(w.id)" />
    </span>
  </div>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>

<style scoped>
.p5-qty { margin-left: 6px; font: 600 0.75rem Inter, sans-serif; color: var(--ink-2); }
.p5-props { display: flex; flex-wrap: wrap; gap: 4px; }
.p5-prop { font-size: 0.62rem; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--line); color: var(--ink-2); background: var(--seal); cursor: help; }
.p5-prop--warn { border-color: var(--bad); color: var(--bad); }
.p5 .p5-mastery { display: inline-flex; align-items: center; gap: 3px; font-size: 0.62rem; font-weight: 600; padding: 1px 7px; border-radius: 999px; border: 1px dashed var(--gold); color: var(--ink-3); background: transparent; }
button.p5-mastery:not(:disabled) { cursor: pointer; }
button.p5-mastery:not(:disabled):hover { border-style: solid; color: var(--ink); }
.p5-mastery.on { border-style: solid; background: linear-gradient(180deg, #ffe9a8, var(--gold-hi)); color: #3a2405; }
.p5-mastery.off { opacity: 0.45; }
.p5-mastery .q-icon { font-size: 11px; }
</style>
