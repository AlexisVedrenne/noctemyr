<script setup lang="ts">
import { fatigueThreshold, nextMutationThreshold, radiationColor } from '../types'
import { injectSheet } from './sheetContext'
import { useCondition } from './useCondition'

/** Fatigue and radiation, with their thresholds. */
const { st, sheet, canEdit } = injectSheet()
const { adjustFatigue, adjustRadiation } = useCondition()
</script>

<template>
  <div class="section">
    <div class="section-title">{{ st('gauges') }}</div>
    <div class="gauge-block">
      <!-- Fatigue -->
      <div class="gauge-row">
        <div class="gauge-header">
          <q-icon name="mdi-sleep" color="orange-4" size="16px" />
          <span class="gauge-name">{{ st('fatigue') }}</span>
          <span class="gauge-value">{{ sheet.fatigue }}/10</span>
          <q-badge v-if="fatigueThreshold(sheet.fatigue)" dense
            :style="{ background: fatigueThreshold(sheet.fatigue)!.color + '33', color: fatigueThreshold(sheet.fatigue)!.color, border: `1px solid ${fatigueThreshold(sheet.fatigue)!.color}55` }"
            class="gauge-badge">
            {{ st(`fatigueLevel.${fatigueThreshold(sheet.fatigue)!.key}`) }}
          </q-badge>
        </div>
        <q-linear-progress
          :value="sheet.fatigue / 10"
          :color="sheet.fatigue >= 6 ? 'deep-orange-6' : 'orange-6'"
          track-color="grey-9" rounded size="12px"
        />
        <div v-if="canEdit" class="resource-controls">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="orange-4"
            :disable="sheet.fatigue <= 0" @click="adjustFatigue(-1)" />
          <q-btn flat round dense icon="mdi-plus" size="xs" color="orange-4"
            :disable="sheet.fatigue >= 10" @click="adjustFatigue(+1)" />
        </div>
      </div>
      <!-- Radiation -->
      <div class="gauge-row" style="margin-top:10px">
        <div class="gauge-header">
          <q-icon name="mdi-radioactive" :style="{ color: radiationColor(sheet.radiation) }" size="16px" />
          <span class="gauge-name">{{ st('radiation') }}</span>
          <span class="gauge-value">{{ sheet.radiation }}/20</span>
          <q-badge v-if="sheet.mutations.length > 0" dense color="lime-9" class="gauge-badge">
            {{ st('mutationCount', { n: sheet.mutations.length }, sheet.mutations.length) }}
          </q-badge>
          <span class="gauge-next" v-if="sheet.radiation < 20">
            {{ st('nextThreshold', { n: nextMutationThreshold(sheet.radiation) }) }}
          </span>
        </div>
        <q-linear-progress
          :value="sheet.radiation / 20"
          :color="sheet.radiation >= 15 ? 'red-6' : sheet.radiation >= 10 ? 'deep-orange-6' : sheet.radiation >= 5 ? 'orange-6' : 'lime-6'"
          track-color="grey-9" rounded size="12px"
        />
        <div v-if="canEdit" class="resource-controls">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="lime-5"
            :disable="sheet.radiation <= 0" @click="adjustRadiation(-1)" />
          <q-btn flat round dense icon="mdi-plus" size="xs" color="lime-5"
            :disable="sheet.radiation >= 20" @click="adjustRadiation(+1)" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.gauge-block { display: flex; flex-direction: column; }
.gauge-row { display: flex; flex-direction: column; gap: 4px; }
.gauge-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  flex-wrap: wrap;
}
.gauge-name { flex: 1; font-weight: 500; }
.gauge-value { font-size: 12px; color: var(--sh-ink-muted); }
.gauge-badge {
  font-size: 11px;
  border-radius: 8px;
  padding: 2px 6px;
}
.gauge-next {
  font-size: 11px;
  color: var(--sh-ink-faint);
  font-style: italic;
}
</style>
