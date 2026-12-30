<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { WEAPONS, WEAPON_KEYS, type WeaponKey } from '../data'
import { signed } from '../rules'
import { injectSheet } from './sheetContext'
import { Signed } from './SheetSigned'
import SheetWeaponRow from './SheetWeaponRow.vue'
import { useWeaponRolls } from './useWeaponRolls'
import { useWeaponTexts } from './useWeaponTexts'

/** Weapons of the SRD carried, the Unarmed Strike, the list to add one. */
const { s, st, canEdit, canRoll, patch, critReady } = injectSheet()
const { locale } = useI18n()
const { weaponProps, masteryMax } = useWeaponTexts()
const { unarmed, rollUnarmed, rollUnarmedDamage, unarmedDamageText } = useWeaponRolls()

const weaponGroup = (k: WeaponKey) => `${WEAPONS[k].martial ? 'martial' : 'simple'}${WEAPONS[k].ranged ? 'Ranged' : 'Melee'}`
const weaponFilter = ref('')
const weaponOptions = computed(() => {
  const q = weaponFilter.value.trim().toLocaleLowerCase(locale.value)
  return WEAPON_KEYS
    .map((k) => ({ value: k, label: st(`weapons.${k}`), caption: `${st(`weaponGroups.${weaponGroup(k)}`)} · ${WEAPONS[k].damage} ${st(`damageTypes.${WEAPONS[k].type}`)}${weaponProps(k).length ? ` · ${weaponProps(k).map((p) => p.label).join(', ')}` : ''}` }))
    .filter((o) => !q || o.label.toLocaleLowerCase(locale.value).includes(q))
})
function filterWeapons(val: string, update: (fn: () => void) => void) {
  update(() => { weaponFilter.value = val })
}
const addWeapon = (key: WeaponKey | null) => {
  if (!key) return
  void patch({ weapons: [...s.value.weapons, { id: crypto.randomUUID(), key, magic: 0, qty: 1 }] })
}
</script>

<template>
  <div class="p5-rule"><span>{{ st('weaponsTitle') }}</span></div>
  <p v-if="masteryMax" class="p5-mastery-count" :title="st('masteryRest')">
    <q-icon name="mdi-star-four-points" />{{ st('masteryCount', { n: s.masteries.length, max: masteryMax }) }}
  </p>
  <p v-if="!s.weapons.length" class="p5-faint">{{ st('noWeapons') }}</p>
  <SheetWeaponRow v-for="w in s.weapons" :key="w.id" :weapon="w" />
  <div class="p5-atk p5-weapon dnd-unarmed">
    <span class="p5-atk-ico"><q-icon name="mdi-hand-back-right" /></span>
    <div class="p5-weapon-main"><span class="p5-atk-name">{{ st('rollX.unarmed') }}<small>{{ st('damageTypes.bludgeoning') }}</small></span></div>
    <div class="p5-weapon-rolls">
      <button type="button" class="p5-roll" :disabled="!canRoll" :aria-label="st('attackRoll', { bonus: signed(unarmed.attack) })" data-shortcut="unarmed.hit" @click="rollUnarmed($event)">
        <b class="p5-num"><q-icon name="mdi-bullseye" class="p5-ico-n" /><Signed :v="unarmed.attack" /></b><span class="p5-roll-cap">{{ st('attackHit') }}</span>
      </button>
      <button type="button" class="p5-roll" :class="{ crit: critReady.unarmed }" :disabled="!canRoll" :aria-label="st('damageRoll', { formula: unarmedDamageText })" data-shortcut="unarmed.damage" @click="rollUnarmedDamage">
        <b class="p5-num"><q-icon name="mdi-water" class="p5-ico-n" />{{ unarmedDamageText }}</b><span class="p5-roll-cap">{{ critReady.unarmed ? st('critShort') : st('damage') }}</span>
      </button>
    </div>
  </div>
  <q-select v-if="canEdit" :model-value="null" :options="weaponOptions" emit-value map-options dense outlined use-input hide-selected fill-input input-debounce="0"
    :label="st('addWeapon')" class="p5-add-weapon" @filter="filterWeapons" @update:model-value="addWeapon($event)">
    <template #prepend><q-icon name="add" /></template>
    <template #option="scope">
      <q-item v-bind="scope.itemProps"><q-item-section><q-item-label>{{ scope.opt.label }}</q-item-label><q-item-label caption>{{ scope.opt.caption }}</q-item-label></q-item-section></q-item>
    </template>
  </q-select>
</template>

<style scoped src="./sheet.css"></style>
<style scoped src="./attacks.css"></style>

<style scoped>
.p5-add-weapon :deep(.q-field__native), .p5-add-weapon :deep(.q-field__label), .p5-add-weapon :deep(.q-field__prepend) { color: var(--ink); }
.p5-add-weapon :deep(.q-field--outlined .q-field__control::before) { border-color: var(--line); }
.p5-add-weapon { margin: 2px 0 8px; }
.p5-mastery-count { margin: -2px 0 8px; display: flex; align-items: center; gap: 5px; font-size: 0.74rem; color: var(--ink-2); }
.p5-mastery-count .q-icon { color: var(--gold); }
</style>
