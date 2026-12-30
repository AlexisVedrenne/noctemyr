<script setup lang="ts">
import { STAT_KEYS, weaponDice } from '../types'
import { injectSheet } from './sheetContext'
import { useAttributes } from './useAttributes'
import { useCondition } from './useCondition'
import { useWeaponRolls } from './useWeaponRolls'

/** Short sheet of a fight: gauges, attributes and weapons to roll. */
const { st, sheet, canEdit, campaignId } = injectSheet()
const { adjustPv, adjustEndurance, adjustResistance, shortRest } = useCondition()
const { poolFor, rollStat } = useAttributes()
const { rollWeapon } = useWeaponRolls()
</script>

<template>
  <!-- Gauges: large bars and buttons -->
  <div class="combat-resources">
    <div class="combat-resource-block">
      <div class="combat-res-top">
        <q-icon name="mdi-heart" color="red-4" size="16px" />
        <span class="combat-res-name">{{ st('hp') }}</span>
        <span class="combat-res-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
      </div>
      <q-linear-progress
        :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
        color="red-6" track-color="grey-9" rounded size="16px" class="q-mb-xs"
      />
      <div v-if="canEdit" class="combat-res-controls">
        <q-btn unelevated round icon="mdi-minus" size="sm" color="red-8"  @click="adjustPv(-1)" />
        <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustPv(+1)" />
      </div>
    </div>

    <div class="combat-resource-block">
      <div class="combat-res-top">
        <q-icon name="mdi-lightning-bolt" color="amber-4" size="16px" />
        <span class="combat-res-name">{{ st('endurance') }}</span>
        <span class="combat-res-value">{{ sheet.enduranceCurrent }} / {{ sheet.enduranceMax }}</span>
      </div>
      <q-linear-progress
        :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
        color="amber-6" track-color="grey-9" rounded size="16px" class="q-mb-xs"
      />
      <div v-if="canEdit" class="combat-res-controls">
        <q-btn unelevated round icon="mdi-minus" size="sm" color="amber-9" @click="adjustEndurance(-1)" />
        <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustEndurance(+1)" />
      </div>
    </div>
  </div>

  <!-- Affinity, resistance, short rest -->
  <div class="combat-strip">
    <div v-if="sheet.affinity" class="combat-affinity">
      <q-icon name="mdi-star-four-points" color="purple-4" size="13px" />
      <span>{{ sheet.affinity }}</span>
    </div>
    <div v-if="canEdit || sheet.resistance > 0" class="combat-resist">
      <q-icon name="mdi-shield-half-full" color="blue-3" size="13px" />
      <template v-if="canEdit">
        <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-6"
          :disable="sheet.resistance <= 0" @click="adjustResistance(-1)" />
        <span class="combat-resist-val">{{ sheet.resistance }}</span>
        <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-5"
          @click="adjustResistance(+1)" />
      </template>
      <span v-else class="combat-resist-val">{{ sheet.resistance }}</span>
    </div>
    <q-btn v-if="canEdit" flat dense no-caps size="xs" icon="mdi-lightning-bolt"
      :label="st('shortRest')" color="amber-5" class="combat-rest-btn"
      @click="shortRest">
      <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
    </q-btn>
  </div>

  <!-- Attributes: a click rolls, no edition -->
  <div class="combat-stats">
    <div
      v-for="key in STAT_KEYS" :key="key"
      class="combat-stat-row"
      :class="{ 'cursor-pointer': !!campaignId }"
      :data-shortcut="`stat.${key}`" @click="campaignId ? rollStat(key) : undefined"
    >
      <span class="combat-stat-name">{{ st(`stats.${key}`) }}</span>
      <div class="combat-stat-pips">
        <div v-for="n in 6" :key="n" class="stat-pip" :class="{ filled: n <= sheet[key] }" />
      </div>
      <span class="combat-pool-btn">
        {{ poolFor(sheet[key]) }}d10
        <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="11px" />
      </span>
    </div>
  </div>

  <!-- Weapons: rolls only -->
  <template v-if="sheet.weapons.length > 0">
    <div class="section-title" style="margin-top: 12px;">{{ st('weapons') }}</div>
    <div class="combat-stats">
      <div
        v-for="w in sheet.weapons" :key="w.id"
        class="combat-stat-row"
        :class="{ 'cursor-pointer': !!campaignId && !!weaponDice(w) }"
        :data-shortcut="`weapon.${w.id}`" @click="campaignId && weaponDice(w) ? rollWeapon(w) : undefined"
      >
        <span class="combat-stat-name">{{ w.name }}</span>
        <span class="combat-weapon-type">{{ st(`weaponTypes.${w.type}`) }}</span>
        <span v-if="weaponDice(w)" class="combat-pool-btn">
          {{ weaponDice(w) }}
          <q-icon v-if="!!campaignId" name="mdi-sword" size="11px" />
        </span>
        <span v-else class="combat-weapon-nodice">{{ st('gmDecides') }}</span>
      </div>
    </div>
  </template>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.combat-resources {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 12px;
}
.combat-resource-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.combat-res-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}
.combat-res-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
}
.combat-res-value {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--sh-ink);
}
.combat-res-controls {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}
.combat-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  flex-wrap: wrap;
}
.combat-affinity {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #ce93d8;
  font-weight: 500;
}
.combat-resist {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #90caf9;
}
.combat-resist-val {
  font-size: 14px;
  font-weight: 700;
  color: #90caf9;
}
.combat-rest-btn {
  margin-left: auto;
  font-size: 11px;
}
.combat-stats {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.combat-stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  transition: background 0.15s, border-color 0.15s;

  &:hover {
    border-color: color-mix(in srgb, var(--sh-accent) 45%, transparent);
    background: color-mix(in srgb, var(--sh-accent) 6%, transparent);
  }
}
.combat-stat-name {
  font-size: 13px;
  font-weight: 600;
  width: 90px;
  flex-shrink: 0;
}
.combat-stat-pips {
  display: flex;
  gap: 3px;
  flex: 1;
}
.combat-pool-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--sh-accent);
  background: color-mix(in srgb, var(--sh-accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--sh-accent) 35%, transparent);
  border-radius: 12px;
  padding: 2px 8px;
  flex-shrink: 0;
  transition: background 0.15s;

  .combat-stat-row:hover & {
    background: var(--sh-accent);
    color: var(--sh-accent-ink);
  }
}
.combat-weapon-type {
  flex: 1;
  font-size: 11px;
  color: var(--sh-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.combat-weapon-nodice {
  font-size: 11px;
  color: var(--sh-ink-faint);
  font-style: italic;
  flex-shrink: 0;
}
</style>
