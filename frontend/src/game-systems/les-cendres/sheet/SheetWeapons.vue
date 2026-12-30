<script setup lang="ts">
import { computed } from 'vue'
import { WEAPON_PRESETS, type LesCendresWeapon } from '../types'
import { emptyWeapon, injectSheet } from './sheetContext'
import { useWeaponRolls } from './useWeaponRolls'

/** Weapons: damage rolls, ammunition, presets and form to add one. */
const { st, sheet, canEdit, campaignId, patch, weaponDraft, showWeaponForm } = injectSheet()
const { rollWeapon, weaponIcon } = useWeaponRolls()

const WEAPON_TYPE_OPTIONS = computed(() => (['melee', 'ranged', 'explosive'] as const).map((value) => ({ label: st(`weaponType.${value}`), value })))

function applyPreset(preset: typeof WEAPON_PRESETS[number]) {
  weaponDraft.value.name    = st(`presets.${preset.key}`)
  weaponDraft.value.type    = preset.type
  weaponDraft.value.damage  = preset.damage
  weaponDraft.value.ammoMax = preset.ammoMax
}

async function addWeapon() {
  if (!weaponDraft.value.name.trim()) return
  const w: LesCendresWeapon = {
    id:      crypto.randomUUID(),
    name:    weaponDraft.value.name.trim(),
    type:    weaponDraft.value.type,
    damage:  weaponDraft.value.damage || '1d6',
    ammo:    weaponDraft.value.ammoMax,
    ammoMax: weaponDraft.value.ammoMax,
  }
  await patch({ weapons: [...sheet.value.weapons, w] })
  weaponDraft.value = emptyWeapon()
  showWeaponForm.value = false
}

async function removeWeapon(id: string) {
  await patch({ weapons: sheet.value.weapons.filter(w => w.id !== id) })
}

async function adjustAmmo(id: string, delta: number) {
  const updated = sheet.value.weapons.map(w => {
    if (w.id !== id) return w
    return { ...w, ammo: Math.max(0, Math.min(w.ammoMax, w.ammo + delta)) }
  })
  await patch({ weapons: updated })
}
</script>

<template>
  <div class="section">
    <div class="section-title">{{ st('weapons') }}</div>
    <div v-for="w in sheet.weapons" :key="w.id" class="weapon-row"
      :class="{ 'cursor-pointer': !!campaignId }"
      :data-shortcut="`weapon.${w.id}`" @click="campaignId ? rollWeapon(w) : undefined">
      <q-icon :name="weaponIcon(w.type)" size="14px" class="weapon-icon" />
      <span class="weapon-name">{{ w.name }}</span>
      <template v-if="w.ammoMax > 0">
        <div class="ammo-controls" @click.stop>
          <q-btn v-if="canEdit" flat round dense icon="mdi-minus" size="xs" color="grey-6"
            :disable="w.ammo <= 0" @click.stop="adjustAmmo(w.id, -1)" />
          <span class="ammo-val">{{ w.ammo }}/{{ w.ammoMax }}</span>
          <q-btn v-if="canEdit" flat round dense icon="mdi-plus" size="xs" color="grey-6"
            :disable="w.ammo >= w.ammoMax" @click.stop="adjustAmmo(w.id, +1)" />
        </div>
      </template>
      <span class="weapon-damage">
        {{ w.damage }}
        <q-icon v-if="!!campaignId" name="mdi-dice-d6" size="11px" />
      </span>
      <q-btn v-if="canEdit" flat round dense icon="mdi-close" size="xs" color="grey-6"
        :aria-label="st('removeWeapon', { name: w.name })"
        @click.stop="removeWeapon(w.id)" />
    </div>
    <div v-if="sheet.weapons.length === 0 && !canEdit" class="empty-text">{{ st('noWeapon') }}</div>

    <template v-if="canEdit">
      <q-btn flat dense no-caps size="sm" icon="mdi-plus" :label="st('addWeapon')"
        color="grey-5" class="add-btn" @click="showWeaponForm = !showWeaponForm" />
      <div v-if="showWeaponForm" class="weapon-form">
        <div class="preset-chips">
          <q-chip v-for="p in WEAPON_PRESETS" :key="p.key"
            dense clickable size="sm" color="grey-9" text-color="grey-4"
            @click="applyPreset(p)">{{ st(`presets.${p.key}`) }}</q-chip>
        </div>
        <div class="weapon-form-row">
          <q-input v-model="weaponDraft.name" dense outlined dark :placeholder="st('weaponName')" :aria-label="st('weaponName')" class="flex-1"
            @keyup.enter="addWeapon" />
          <q-select v-model="weaponDraft.type" :options="WEAPON_TYPE_OPTIONS"
            emit-value map-options dense outlined dark :aria-label="st('weaponTypeLabel')" style="width:110px" />
          <q-input v-model="weaponDraft.damage" dense outlined dark :placeholder="st('weaponDice')" :aria-label="st('weaponDice')" style="width:60px" />
          <q-input v-model.number="weaponDraft.ammoMax" dense outlined dark type="number"
            :placeholder="st('weaponAmmo')" :aria-label="st('weaponAmmo')" style="width:55px" />
          <q-btn flat round dense icon="mdi-check" color="green-4" :aria-label="st('confirmWeapon')"
            :disable="!weaponDraft.name.trim()" @click="addWeapon" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.weapon-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  margin-bottom: 4px;
  transition: background 0.15s;

  &:hover { background: rgba(239,83,80,0.1); }
}
.weapon-icon { color: #ef9a9a; flex-shrink: 0; }
.weapon-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ammo-controls {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.ammo-val {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 28px;
  text-align: center;
}
.weapon-damage {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: #ef9a9a;
  background: rgba(239, 83, 80, 0.12);
  border: 1px solid rgba(239, 83, 80, 0.25);
  border-radius: 10px;
  padding: 1px 7px;
  flex-shrink: 0;
}
.add-btn { margin-top: 4px; }
.weapon-form {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.weapon-form-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
