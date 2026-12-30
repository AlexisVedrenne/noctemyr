<script setup lang="ts">
import { STAT_KEYS } from '../types'
import { injectSheet } from './sheetContext'
import { useAttributes } from './useAttributes'

/** Attributes (click = roll), points left. */
const { st, sheet, canEdit, campaignId } = injectSheet()
const { pool, inProgressionMode, adjustStat, canIncrease, canDecrease, adjustPool, poolFor, rollStat } = useAttributes()
</script>

<template>
  <div class="section">
    <div class="section-title">
      {{ st('attributes') }}
      <template v-if="canEdit && inProgressionMode">
        <q-badge color="purple-9" class="pool-badge">
          <q-icon name="mdi-arrow-up-bold" size="10px" /> {{ st('freeProgression') }}
        </q-badge>
        <div class="pool-edit-row">
          <span class="pool-edit-label">{{ st('creationPool') }}</span>
          <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
            :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
          <span class="pool-edit-val">{{ sheet.statPool }}</span>
          <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
            @click.stop="adjustPool(+1)" />
        </div>
      </template>
      <template v-else-if="canEdit">
        <q-badge :color="pool.used > pool.total ? 'negative' : 'grey-8'" class="pool-badge">
          {{ st('pointsLeft', { n: pool.total - pool.used }) }}
        </q-badge>
        <div class="pool-edit-row">
          <span class="pool-edit-label">{{ st('pool') }}</span>
          <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
            :disable="sheet.statPool <= pool.used" @click.stop="adjustPool(-1)" />
          <span class="pool-edit-val">{{ sheet.statPool }}</span>
          <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
            @click.stop="adjustPool(+1)" />
        </div>
      </template>
      <q-badge v-else
        :color="pool.used > pool.total ? 'negative' : pool.used === pool.total ? 'green-9' : 'grey-8'"
        class="pool-badge">{{ st('pointsLeft', { n: pool.total - pool.used }) }}</q-badge>
    </div>
    <div class="stats-grid">
      <div v-for="key in STAT_KEYS" :key="key" class="stat-row"
        :class="{ 'cursor-pointer': !!campaignId }"
        :data-shortcut="`stat.${key}`" @click="campaignId ? rollStat(key) : undefined">
        <div class="stat-info">
          <div class="stat-name-row">
            <span class="stat-name">{{ st(`stats.${key}`) }}</span>
            <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="12px" class="roll-hint" />
            <q-tooltip v-if="!!campaignId">{{ st('rollTip', { formula: `${poolFor(sheet[key])}d10` }) }}</q-tooltip>
          </div>
          <span class="stat-cover">{{ st(`covers.${key}`) }}</span>
        </div>
        <div class="stat-right">
          <span class="pool-hint">{{ poolFor(sheet[key]) }}d10</span>
          <template v-if="canEdit">
            <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
              :disable="!canDecrease(key)" @click.stop="adjustStat(key, -1)" />
            <div class="stat-pip-row" @click.stop>
              <div v-for="n in 6" :key="n" class="stat-pip"
                :class="{ filled: n <= sheet[key], possible: canEdit && n === sheet[key] + 1 && canIncrease(key) }"
                @click="canEdit && n > sheet[key] ? adjustStat(key, n - sheet[key]) : canEdit && n <= sheet[key] ? adjustStat(key, n - sheet[key]) : null" />
            </div>
            <q-btn flat round dense icon="mdi-plus" size="xs" color="purple-4"
              :disable="!canIncrease(key)" @click.stop="adjustStat(key, +1)" />
          </template>
          <template v-else>
            <div class="stat-pip-row">
              <div v-for="n in 6" :key="n" class="stat-pip" :class="{ filled: n <= sheet[key] }" />
            </div>
          </template>
          <span class="stat-val">{{ sheet[key] }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.pool-badge {
  font-family: var(--sh-font);
  font-size: 10px;
}
.pool-edit-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.pool-edit-label {
  font-size: 11px;
  color: var(--sh-ink-faint);
  margin-right: 2px;
}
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
  gap: 8px;
}
.stat-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--sh-surface);
  border: 1px solid var(--sh-line);
  min-width: 0;
}
.stat-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.stat-name-row {
  display: flex;
  align-items: center;
  gap: 5px;
}
.stat-name {
  font-size: 13px;
  font-weight: 600;
}
.roll-hint {
  color: var(--sh-ink-faint);
  opacity: 0.6;
  transition: opacity 0.15s;
}
.stat-row:hover .roll-hint {
  opacity: 1;
  color: var(--sh-accent);
}
.stat-cover {
  font-size: 11px;
  color: var(--sh-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stat-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.pool-hint {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 28px;
  text-align: right;
}
.stat-pip-row {
  display: flex;
  gap: 3px;
}
.stat-val {
  font-size: 1.05rem;
  font-weight: 700;
  min-width: 16px;
  text-align: center;
}
// Narrow sheet (phone, combat side panel): name and covered actions on one line, dice / dots /
// − + below, bigger dots for a finger.
@container sheet (max-width: 440px) {
  .stat-row { flex-wrap: wrap; row-gap: 6px; }
  .stat-info { flex-basis: 100%; }
  .stat-cover { white-space: normal; }
  .stat-right { width: 100%; justify-content: flex-end; gap: 6px; }
  .stat-pip-row { gap: 6px; }
}
</style>
