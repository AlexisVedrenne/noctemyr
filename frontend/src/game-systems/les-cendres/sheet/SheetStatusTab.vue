<script setup lang="ts">
import { injectSheet } from './sheetContext'
import SheetGauges from './SheetGauges.vue'
import { useCondition } from './useCondition'

/** Tab "status": hit points, supplies, fatigue and radiation, rests. */
const { st, sheet, canEdit } = injectSheet()
const { adjustPv, adjustResource, useMedicine, shortRest, longRest } = useCondition()
</script>

<template>
  <!-- Hit points -->
  <div class="section">
    <div class="resource-block">
      <div class="resource-header">
        <q-icon name="mdi-heart" color="red-4" />
        <span class="resource-name">{{ st('hpLong') }}</span>
        <span class="resource-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
      </div>
      <q-linear-progress
        :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
        color="red-6" track-color="grey-9" rounded size="14px"
      />
      <div v-if="canEdit" class="resource-controls">
        <q-btn flat round dense icon="mdi-minus" size="sm" color="red-4"   @click="adjustPv(-1)" />
        <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustPv(+1)" />
      </div>
    </div>
  </div>

  <!-- Survival supplies -->
  <div class="section">
    <div class="section-title">{{ st('survival') }}</div>
    <div class="survival-grid">
      <!-- Water -->
      <div class="survival-resource">
        <div class="surv-header">
          <q-icon name="mdi-water" color="blue-4" size="16px" />
          <span class="surv-name">{{ st('water') }}</span>
          <span class="surv-value">{{ sheet.eau }}/5</span>
        </div>
        <div class="surv-pips">
          <div v-for="n in 5" :key="n" class="surv-pip" :class="{ filled: n <= sheet.eau, water: true }" />
        </div>
        <div v-if="canEdit" class="resource-controls">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="blue-4"
            :disable="sheet.eau <= 0" @click="adjustResource('eau', -1)" />
          <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-4"
            :disable="sheet.eau >= 5" @click="adjustResource('eau', +1)" />
        </div>
      </div>
      <!-- Food -->
      <div class="survival-resource">
        <div class="surv-header">
          <q-icon name="mdi-food-apple" color="green-4" size="16px" />
          <span class="surv-name">{{ st('food') }}</span>
          <span class="surv-value">{{ sheet.nourriture }}/5</span>
        </div>
        <div class="surv-pips">
          <div v-for="n in 5" :key="n" class="surv-pip" :class="{ filled: n <= sheet.nourriture, food: true }" />
        </div>
        <div v-if="canEdit" class="resource-controls">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="green-4"
            :disable="sheet.nourriture <= 0" @click="adjustResource('nourriture', -1)" />
          <q-btn flat round dense icon="mdi-plus" size="xs" color="green-4"
            :disable="sheet.nourriture >= 5" @click="adjustResource('nourriture', +1)" />
        </div>
      </div>
      <!-- Medicine -->
      <div class="survival-resource">
        <div class="surv-header">
          <q-icon name="mdi-medical-bag" color="teal-4" size="16px" />
          <span class="surv-name">{{ st('medicine') }}</span>
          <span class="surv-value">{{ sheet.medecine }}/3</span>
        </div>
        <div class="surv-pips">
          <div v-for="n in 3" :key="n" class="surv-pip" :class="{ filled: n <= sheet.medecine, med: true }" />
        </div>
        <div v-if="canEdit" class="resource-controls">
          <q-btn flat round dense icon="mdi-minus" size="xs" color="teal-4"
            :disable="sheet.medecine <= 0" @click="adjustResource('medecine', -1)" />
          <q-btn flat round dense icon="mdi-plus" size="xs" color="teal-4"
            :disable="sheet.medecine >= 3" @click="adjustResource('medecine', +1)" />
          <q-btn flat dense no-caps size="xs" icon="mdi-needle" :label="st('useMedicine')"
            color="teal-4" :disable="sheet.medecine <= 0" data-shortcut="medicine" @click="useMedicine">
            <q-tooltip>{{ st('useMedicineTip') }}</q-tooltip>
          </q-btn>
        </div>
      </div>
    </div>
  </div>

  <SheetGauges />

  <!-- Rests -->
  <div v-if="canEdit" class="section rest-section">
    <q-btn flat dense no-caps class="rest-btn" icon="mdi-sleep-off" :label="st('shortRest')"
      color="amber-4" @click="shortRest">
      <q-tooltip>{{ st('shortRestTip') }}</q-tooltip>
    </q-btn>
    <q-btn flat dense no-caps class="rest-btn" icon="mdi-weather-night" :label="st('longRest')"
      color="blue-3" @click="longRest">
      <q-tooltip>{{ st('longRestTip') }}</q-tooltip>
    </q-btn>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.resource-block { display: flex; flex-direction: column; gap: 4px; }
.resource-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.resource-name { flex: 1; font-weight: 500; }
.resource-value { font-weight: 600; font-size: 13px; color: var(--sh-ink); }
.survival-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.survival-resource {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.surv-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.surv-name { flex: 1; font-weight: 500; }
.surv-value { font-size: 12px; color: var(--sh-ink-muted); }
.surv-pips {
  display: flex;
  gap: 4px;
}
.surv-pip {
  flex: 1;
  height: 8px;
  border-radius: 3px;
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12);
  transition: background 0.15s;

  &.filled.water  { background: #1565c0; border-color: #42a5f5; }
  &.filled.food   { background: #2e7d32; border-color: #66bb6a; }
  &.filled.med    { background: #00695c; border-color: #4db6ac; }
}
.rest-section { display: flex; gap: 8px; }
.rest-btn {
  flex: 1;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 12px;
}
</style>
