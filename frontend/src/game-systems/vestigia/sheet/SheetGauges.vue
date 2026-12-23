<script setup lang="ts">
import { injectSheet } from './sheetContext'
import { useCondition } from './useCondition'

/** Hit points, endurance, rests. */
const { st, sheet, canEdit } = injectSheet()
const { adjustPv, adjustEndurance, shortRest, longRest } = useCondition()
</script>

<template>
  <div class="section resources-section">
    <div class="resource-block">
      <div class="resource-header">
        <q-icon name="mdi-heart" color="red-4" />
        <span class="resource-name">{{ st('hp') }}</span>
        <span class="resource-value">{{ sheet.pvCurrent }} / {{ sheet.pvMax }}</span>
      </div>
      <q-linear-progress
        :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
        color="red-6" track-color="grey-9" rounded size="14px"
      />
      <div v-if="canEdit" class="resource-controls">
        <q-btn flat round dense icon="mdi-minus" size="sm" color="red-4"  @click="adjustPv(-1)" />
        <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustPv(+1)" />
      </div>
    </div>

    <div class="resource-block">
      <div class="resource-header">
        <q-icon name="mdi-lightning-bolt" color="amber-4" />
        <span class="resource-name">{{ st('endurance') }}</span>
        <span class="resource-value">{{ sheet.enduranceCurrent }} / {{ sheet.enduranceMax }}</span>
      </div>
      <q-linear-progress
        :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
        color="amber-6" track-color="grey-9" rounded size="14px"
      />
      <div v-if="canEdit" class="resource-controls">
        <q-btn flat round dense icon="mdi-minus" size="sm" color="amber-4"  @click="adjustEndurance(-1)" />
        <q-btn flat round dense icon="mdi-plus"  size="sm" color="green-4" @click="adjustEndurance(+1)" />
      </div>
    </div>
  </div>

  <!-- Rests -->
  <div v-if="canEdit" class="section rest-section">
    <q-btn flat dense no-caps class="rest-btn" icon="mdi-lightning-bolt" :label="st('shortRest')"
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
.resources-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.resource-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.resource-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.resource-name {
  flex: 1;
  font-weight: 500;
}
.resource-value {
  font-weight: 600;
  font-size: 13px;
  color: var(--sh-ink);
}
.resource-controls {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 2px;
}
.rest-section {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
}
.rest-btn {
  flex: 1;
  border-radius: 6px;
  background: var(--sh-surface);
  font-size: 12px;
}
</style>
