<script setup lang="ts">
import { computed } from 'vue'
import { WEAPON_TYPES, weaponDice, type VestigiaWeapon } from '../types'
import { emptyWeapon, injectSheet } from './sheetContext'
import { useWeaponRolls } from './useWeaponRolls'

/** Weapons: damage rolls and form to add one. */
const { st, sheet, canEdit, campaignId, patch, weaponDraft } = injectSheet()
const { rollWeapon } = useWeaponRolls()

const weaponTypeOptions = computed(() => WEAPON_TYPES.map(wt => ({ label: st(`weaponTypes.${wt}`), value: wt })))

async function addWeapon() {
  if (!weaponDraft.value.name.trim()) return
  const newWeapon: VestigiaWeapon = {
    id: crypto.randomUUID(),
    name: weaponDraft.value.name.trim(),
    type: weaponDraft.value.type,
  }
  await patch({ weapons: [...sheet.value.weapons, newWeapon] })
  weaponDraft.value = emptyWeapon()
}

async function removeWeapon(id: string) {
  await patch({ weapons: sheet.value.weapons.filter(w => w.id !== id) })
}
</script>

<template>
  <div class="section">
    <div class="section-title">{{ st('weapons') }}</div>

    <!-- List -->
    <div v-for="w in sheet.weapons" :key="w.id" class="weapon-row"
      :class="{ 'cursor-pointer': !!campaignId }"
      :data-shortcut="`weapon.${w.id}`" @click="campaignId ? rollWeapon(w) : undefined"
    >
      <span class="weapon-name">{{ w.name }}</span>
      <span class="weapon-dice-tag">
        {{ weaponDice(w) }}
        <q-icon v-if="!!campaignId" name="mdi-dice-d6" size="11px" />
      </span>
      <q-tooltip v-if="!!campaignId">{{ st('rollDamageTip', { formula: weaponDice(w) }) }}</q-tooltip>
      <q-btn v-if="canEdit"
        flat round dense icon="mdi-close" size="xs" color="grey-6"
        :aria-label="st('removeWeapon', { name: w.name })"
        @click.stop="removeWeapon(w.id)" />
    </div>
    <div v-if="sheet.weapons.length === 0 && !canEdit" class="weapon-empty">{{ st('noWeapon') }}</div>

    <!-- Form to add one -->
    <div v-if="canEdit" class="weapon-add-form">
      <q-input
        v-model="weaponDraft.name"
        dense outlined dark :placeholder="st('weaponName')" :aria-label="st('weaponName')"
        class="weapon-name-input"
        @keyup.enter="addWeapon"
      />
      <q-select
        v-model="weaponDraft.type"
        :options="weaponTypeOptions"
        emit-value map-options
        dense outlined dark :aria-label="st('weaponType')"
        class="weapon-type-select"
      />
      <q-btn flat round dense icon="mdi-plus" color="green-4"
        :aria-label="st('addWeapon')"
        :disable="!weaponDraft.name.trim()"
        @click="addWeapon" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
// Narrow sheet (phone, combat side panel): name and covered actions on one line, dice / dots /
// − + below, bigger dots for a finger.
@container sheet (max-width: 440px) {
  .weapon-type-select { width: auto; flex: 1; }
}
.weapon-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  margin-bottom: 4px;
}
.weapon-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.weapon-dice-tag {
  font-size: 11px;
  font-weight: 700;
  color: #ef9a9a;
  background: rgba(239, 83, 80, 0.12);
  border: 1px solid rgba(239, 83, 80, 0.25);
  border-radius: 10px;
  padding: 1px 7px;
  flex-shrink: 0;
}
.weapon-empty {
  font-size: 12px;
  color: var(--sh-ink-muted);
  font-style: italic;
  padding: 4px 8px;
}
.weapon-add-form {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.weapon-name-input {
  flex: 1;
  min-width: 100px;
}
.weapon-type-select {
  width: 140px;
  flex-shrink: 0;
}
</style>
