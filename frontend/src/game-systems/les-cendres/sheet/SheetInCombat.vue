<script setup lang="ts">
import { STAT_ICONS, radiationColor } from '../types'
import { injectSheet } from './sheetContext'
import { useCondition } from './useCondition'
import { STAT_KEYS, useStats } from './useStats'
import { useWeaponRolls } from './useWeaponRolls'

/** Short sheet of a fight: gauges, stats and weapons to roll. */
const { st, sheet, canEdit, campaignId } = injectSheet()
const { adjustPv, shortRest } = useCondition()
const { modLabel, rollFormula, rollStat } = useStats()
const { rollWeapon, weaponIcon } = useWeaponRolls()
</script>

<template>
  <!-- Hit points -->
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
        <q-btn unelevated round icon="mdi-minus" size="sm" color="red-8"   @click="adjustPv(-1)" />
        <q-btn unelevated round icon="mdi-plus"  size="sm" color="green-8" @click="adjustPv(+1)" />
      </div>
    </div>
  </div>

  <!-- Survival gauges, small -->
  <div class="combat-strip">
    <div v-for="(icon, key) in { eau: 'mdi-water', nourriture: 'mdi-food-apple', medecine: 'mdi-medical-bag' }"
      :key="key" class="combat-res-mini">
      <q-icon :name="icon" size="12px" />
      <span>{{ sheet[key as 'eau' | 'nourriture' | 'medecine'] }}</span>
    </div>
    <div class="combat-res-mini" :style="{ color: sheet.fatigue >= 6 ? '#ff7043' : sheet.fatigue >= 3 ? '#ffa726' : '#9e9e9e' }">
      <q-icon name="mdi-sleep" size="12px" />
      <span>{{ sheet.fatigue }}</span>
    </div>
    <div class="combat-res-mini" :style="{ color: radiationColor(sheet.radiation) }">
      <q-icon name="mdi-radioactive" size="12px" />
      <span>{{ sheet.radiation }}</span>
    </div>
    <q-btn v-if="canEdit" flat dense no-caps size="xs" icon="mdi-sleep-off" :label="st('shortRest')"
      color="amber-5" class="q-ml-auto" @click="shortRest">
      <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
    </q-btn>
  </div>

  <!-- Stats: a click rolls 2d6 + modifier -->
  <div class="section-title" style="margin-top:8px">{{ st('stats') }}</div>
  <div class="combat-stats">
    <div
      v-for="key in STAT_KEYS" :key="key"
      class="combat-stat-row"
      :class="{ 'cursor-pointer': !!campaignId }"
      :data-shortcut="`stat.${key}`" @click="campaignId ? rollStat(key) : undefined"
    >
      <q-icon :name="STAT_ICONS[key]" size="14px" class="combat-stat-icon" />
      <span class="combat-stat-name">{{ st(`statNames.${key}`) }}</span>
      <span class="combat-mod-badge" :class="{ negative: sheet[key] < 0 }">
        {{ modLabel(sheet[key]) }}
      </span>
      <span class="combat-pool-btn">
        {{ rollFormula(sheet[key]) }}
        <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="11px" />
      </span>
    </div>
  </div>

  <!-- Weapons -->
  <template v-if="sheet.weapons.length > 0">
    <div class="section-title" style="margin-top:12px">{{ st('weapons') }}</div>
    <div class="combat-stats">
      <div
        v-for="w in sheet.weapons" :key="w.id"
        class="combat-stat-row"
        :class="{ 'cursor-pointer': !!campaignId }"
        :data-shortcut="`weapon.${w.id}`" @click="campaignId ? rollWeapon(w) : undefined"
      >
        <q-icon :name="weaponIcon(w.type)" size="14px" class="combat-stat-icon" />
        <span class="combat-stat-name">{{ w.name }}</span>
        <span v-if="w.ammoMax > 0" class="combat-ammo">{{ w.ammo }}/{{ w.ammoMax }}</span>
        <span class="combat-pool-btn">
          {{ w.damage }}
          <q-icon v-if="!!campaignId" name="mdi-sword" size="11px" />
        </span>
      </div>
    </div>
  </template>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.combat-resources { display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px; }
.combat-resource-block { display: flex; flex-direction: column; gap: 4px; }
.combat-res-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}
.combat-res-name { flex: 1; font-size: 13px; font-weight: 600; }
.combat-res-value { font-size: 16px; font-weight: 700; }
.combat-res-controls { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.combat-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--sh-surface);
  border: 1px solid rgba(255,255,255,0.06);
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.combat-res-mini {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 700;
  color: var(--sh-ink-muted);
}
.combat-stats { display: flex; flex-direction: column; gap: 4px; }
.combat-stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  transition: background 0.15s;

  &:hover { background: rgba(255,87,34,0.12); }
}
.combat-stat-icon { color: #ff7043; flex-shrink: 0; }
.combat-stat-name { flex: 1; font-size: 13px; font-weight: 600; }
.combat-mod-badge {
  font-size: 14px;
  font-weight: 700;
  min-width: 26px;
  text-align: center;
  color: #ef9a9a;

  &.negative { color: #78909c; }
}
.combat-ammo {
  font-size: 11px;
  color: var(--sh-ink-muted);
  flex-shrink: 0;
}
.combat-pool-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: #ffab91;
  background: rgba(255,87,34,0.15);
  border: 1px solid rgba(255,87,34,0.30);
  border-radius: 12px;
  padding: 2px 8px;
  flex-shrink: 0;
  transition: background 0.15s;

  .combat-stat-row:hover & {
    background: rgba(255,87,34,0.28);
    color: #ffccbc;
  }
}
</style>
