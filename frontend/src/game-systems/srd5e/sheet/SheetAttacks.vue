<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { keptD20 } from 'src/utils/chatRoll'
import { ABILITIES, type Ability } from '../data'
import { abilityMod, armorUntrained, damageFormula, parseDamage, signed, spellAbility, type DisReason } from '../rules'
import type { Srd5eAttack } from '../types'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'

/** Attacks typed by hand (spells, monsters' weapons, house rules): list and form. */
const { s, st, canEdit, canRoll, target, patch, send, rollD20, abilityName, critReady } = injectSheet()

const emptyAttack = (): Srd5eAttack => ({ id: '', name: '', ability: 'str', proficient: true, bonus: 0, damage: '1d6', damageType: '', addModifier: true })
const attackDraft = reactive<Srd5eAttack>(emptyAttack())
const attackFormOpen = ref(false)
const attackAbilityOptions = computed(() => [
  ...ABILITIES.map((a) => ({ value: a, label: abilityName(a) })),
  ...(spellAbility(s.value) ? [{ value: 'spell', label: st('attackSpell') }] : []),
])
function openAttack(a?: Srd5eAttack) {
  Object.assign(attackDraft, a ? { ...a } : emptyAttack())
  attackFormOpen.value = true
}
async function saveAttack() {
  if (!attackDraft.name.trim() || !parseDamage(attackDraft.damage)) return
  const item = { ...attackDraft, name: attackDraft.name.trim(), id: attackDraft.id || crypto.randomUUID() }
  const list = attackDraft.id ? s.value.attacks.map((a) => (a.id === attackDraft.id ? item : a)) : [...s.value.attacks, item]
  attackFormOpen.value = false
  await patch({ attacks: list })
}
const removeAttack = (id: string) => patch({ attacks: s.value.attacks.filter((a) => a.id !== id) })

function attackAbility(a: Srd5eAttack): Ability {
  return a.ability === 'spell' ? (spellAbility(s.value) ?? 'int') : a.ability
}
const attackBonus = (a: Srd5eAttack) => abilityMod(s.value, attackAbility(a)) + (a.proficient ? s.value.proficiencyBonus : 0) + a.bonus
const damageMod = (a: Srd5eAttack) => (a.addModifier ? abilityMod(s.value, attackAbility(a)) : 0)
const attackIcon = (a: Srd5eAttack) => (a.ability === 'spell' ? 'mdi-auto-fix' : a.ability === 'dex' ? 'mdi-bow-arrow' : 'mdi-sword')

/** Custom attacks with Strength or Dexterity: Disadvantage in an armor without training. */
const attackDis = (a: Srd5eAttack): DisReason[] => (armorUntrained(s.value) && ['str', 'dex'].includes(attackAbility(a)) ? ['armor'] : [])
async function rollAttack(e: MouseEvent, a: Srd5eAttack) {
  const t = target.value
  const label = t ? st('roll.attackOn', { name: a.name, target: t.name, ac: t.defense ?? '?' }) : st('roll.attack', { name: a.name })
  const msg = await rollD20(e, attackBonus(a), label, attackDis(a))
  if (msg) critReady[a.id] = keptD20(msg) === 20
}
async function rollDamage(a: Srd5eAttack) {
  const crit = !!critReady[a.id]
  const formula = damageFormula(a.damage, damageMod(a), crit)
  if (!formula) return
  const type = a.damageType ? ` (${a.damageType})` : ''
  await send(formula, `${st(crit ? 'roll.critDamage' : 'roll.damage', { name: a.name })}${type}`)
  critReady[a.id] = false
}
</script>

<template>
  <div class="p5-rule"><span>{{ st('otherAttacks') }}</span></div>
  <p v-if="!s.attacks.length" class="p5-faint">{{ st('noAttacks') }}</p>
  <div v-for="a in s.attacks" :key="a.id" class="p5-atk dnd-attack">
    <span class="p5-atk-ico"><q-icon :name="attackIcon(a)" /></span>
    <span class="p5-atk-name">{{ a.name }}<small v-if="a.damageType">{{ a.damageType }}</small></span>
    <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(attackBonus(a)) })" @click="rollAttack($event, a)">
      <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="attackBonus(a)" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
    </button>
    <button type="button" class="p5-roll" :class="{ crit: critReady[a.id] }" :disabled="!canRoll || !damageFormula(a.damage, damageMod(a), false)"
      :aria-label="st('damageRoll', { formula: damageFormula(a.damage, damageMod(a), !!critReady[a.id]) ?? a.damage })" @click="rollDamage(a)">
      <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ damageFormula(a.damage, damageMod(a), !!critReady[a.id]) ?? a.damage }}</b>
      <span class="p5-roll-cap">{{ critReady[a.id] ? st('critShort') : st('damage') }}</span>
      <q-tooltip v-if="critReady[a.id]">{{ st('critReady') }}</q-tooltip>
    </button>
    <span v-if="canEdit" class="p5-atk-edit">
      <q-btn flat round dense size="xs" icon="mdi-pencil" :aria-label="st('edit', { name: a.name })" @click="openAttack(a)" />
      <q-btn flat round dense size="xs" icon="mdi-close" :aria-label="st('remove', { name: a.name })" @click="removeAttack(a.id)" />
    </span>
  </div>
  <button v-if="canEdit && !attackFormOpen" type="button" class="p5-add" @click="openAttack()"><q-icon name="add" />{{ st('addAttack') }}</button>
  <q-form v-if="attackFormOpen" class="p5-form" @submit.prevent="saveAttack">
    <q-input v-model="attackDraft.name" dense outlined autofocus :label="st('attackName')" />
    <q-select v-model="attackDraft.ability" :options="attackAbilityOptions" emit-value map-options dense outlined :label="st('attackAbility')" />
    <q-input v-model="attackDraft.damage" dense outlined :label="st('attackDamage')" :error="!parseDamage(attackDraft.damage)" :error-message="st('invalidDamage')" />
    <q-input v-model="attackDraft.damageType" dense outlined :label="st('attackDamageType')" />
    <q-input v-model.number="attackDraft.bonus" type="number" dense outlined :label="st('attackBonus')" />
    <q-toggle v-model="attackDraft.proficient" :label="st('attackProficient')" />
    <q-toggle v-model="attackDraft.addModifier" :label="st('attackAddMod')" />
    <div class="p5-form-foot">
      <q-btn flat dense no-caps :label="st('cancel')" @click="attackFormOpen = false" />
      <q-btn unelevated dense no-caps class="p5-ok" type="submit" :label="st('saveBtn')" :disable="!attackDraft.name.trim() || !parseDamage(attackDraft.damage)" />
    </div>
  </q-form>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>
<style scoped src="./forms.css"></style>
