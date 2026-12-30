<script setup lang="ts">
import { STAT_ICONS } from '../types'
import { injectSheet } from './sheetContext'
import { STAT_KEYS, useStats } from './useStats'

/** The five stats (click = roll), points left, defense. */
const { st, sheet, canEdit, campaignId } = injectSheet()
const { statPool, inProgressionMode, adjustStat, canIncrease, canDecrease, adjustPool, modLabel, rollFormula, rollStat } = useStats()
</script>

<template>
  <div class="section">
    <div class="section-title">
      {{ st('stats') }}
      <template v-if="canEdit && inProgressionMode">
        <q-badge color="deep-orange-9" class="pool-badge">
          <q-icon name="mdi-arrow-up-bold" size="10px" /> {{ st('freeProgression') }}
        </q-badge>
        <div class="pool-edit-row">
          <span class="pool-edit-label">{{ st('creationPool') }}</span>
          <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5" :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
          <span class="pool-edit-val">{{ sheet.statPool }}</span>
          <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5" @click.stop="adjustPool(+1)" />
        </div>
      </template>
      <template v-else-if="canEdit">
        <q-badge :color="statPool.used > statPool.total ? 'negative' : 'grey-8'" class="pool-badge">
          {{ st('pointsLeft', { n: statPool.total - statPool.used }) }}
        </q-badge>
        <div class="pool-edit-row">
          <span class="pool-edit-label">{{ st('pool') }}</span>
          <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5" :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
          <span class="pool-edit-val">{{ sheet.statPool }}</span>
          <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5" @click.stop="adjustPool(+1)" />
        </div>
      </template>
      <q-badge v-else
        :color="statPool.used > statPool.total ? 'negative' : 'green-9'"
        class="pool-badge">{{ st('pointsLeft', { n: statPool.total - statPool.used }) }}</q-badge>
    </div>
    <div class="stats-grid">
      <div v-for="key in STAT_KEYS" :key="key" class="stat-row"
        :class="{ 'cursor-pointer': !!campaignId }"
        :data-shortcut="`stat.${key}`" @click="campaignId ? rollStat(key) : undefined">
        <q-icon :name="STAT_ICONS[key]" size="16px" class="stat-icon" />
        <div class="stat-info">
          <span class="stat-name">{{ st(`statNames.${key}`) }}</span>
          <span class="stat-formula">{{ rollFormula(sheet[key]) }}</span>
        </div>
        <div class="stat-right">
          <template v-if="canEdit">
            <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
              :disable="!canDecrease(key)" @click.stop="adjustStat(key, -1)" />
          </template>
          <span class="stat-mod" :class="{
            positive: sheet[key] > 0,
            negative: sheet[key] < 0,
            zero:     sheet[key] === 0,
          }">{{ modLabel(sheet[key]) }}</span>
          <template v-if="canEdit">
            <q-btn flat round dense icon="mdi-plus" size="xs" color="deep-orange-4"
              :disable="!canIncrease(key)" @click.stop="adjustStat(key, +1)" />
          </template>
        </div>
      </div>
    </div>

    <!-- Defense -->
    <div class="defense-row">
      <q-icon name="mdi-shield-half-full" color="blue-3" size="14px" />
      <span class="defense-label">{{ st('defense') }}</span>
      <span class="defense-value">{{ sheet.defense }}</span>
      <span class="defense-formula">{{ st('defenseFormula') }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.pool-badge { font-family: var(--sh-font); font-size: 11px; }
.pool-edit-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.pool-edit-label { font-size: 11px; color: var(--sh-ink-faint); margin-right: 2px; }
.pool-edit-val {
  font-size: 12px;
  font-weight: 700;
  min-width: 18px;
  text-align: center;
  color: var(--sh-ink-muted);
}
.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--sh-surface);
  transition: background 0.15s;

  &:hover { background: rgba(255,87,34,0.1); }
}
.stat-icon { color: #ff7043; flex-shrink: 0; }
.stat-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.stat-name { font-size: 13px; font-weight: 600; }
.stat-formula { font-size: 11px; color: var(--sh-ink-faint); }
.stat-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.stat-mod {
  font-size: 18px;
  font-weight: 700;
  min-width: 30px;
  text-align: center;

  &.positive { color: #ef9a9a; }
  &.negative { color: #78909c; }
  &.zero     { color: var(--sh-ink-faint); }
}
.defense-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgba(33, 150, 243, 0.06);
  font-size: 12px;
}
.defense-label { flex: 1; color: #90caf9; font-weight: 500; }
.defense-value { font-size: 16px; font-weight: 700; color: #90caf9; }
.defense-formula { font-size: 11px; color: var(--sh-ink-faint); }
</style>
