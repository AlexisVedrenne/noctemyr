<script setup lang="ts">
import { radiationColor } from '../types'
import { injectSheet } from './sheetContext'

/** Gauges only (token bar, lists). */
const { sheet } = injectSheet()
</script>

<template>
  <div class="compact-resources">
    <!-- Hit points -->
    <div class="resource-row">
      <q-icon name="mdi-heart" color="red-4" size="14px" />
      <q-linear-progress
        :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
        color="red-6" track-color="grey-9" rounded size="10px" class="flex-1"
      />
      <span class="res-label">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
    </div>
    <!-- Water -->
    <div class="resource-row">
      <q-icon name="mdi-water" color="blue-4" size="14px" />
      <q-linear-progress :value="sheet.eau / 5" color="blue-6" track-color="grey-9" rounded size="10px" class="flex-1" />
      <span class="res-label">{{ sheet.eau }}/5</span>
    </div>
    <!-- Food -->
    <div class="resource-row">
      <q-icon name="mdi-food-apple" color="green-4" size="14px" />
      <q-linear-progress :value="sheet.nourriture / 5" color="green-6" track-color="grey-9" rounded size="10px" class="flex-1" />
      <span class="res-label">{{ sheet.nourriture }}/5</span>
    </div>
    <!-- Medicine -->
    <div class="resource-row">
      <q-icon name="mdi-medical-bag" color="teal-4" size="14px" />
      <q-linear-progress :value="sheet.medecine / 3" color="teal-6" track-color="grey-9" rounded size="10px" class="flex-1" />
      <span class="res-label">{{ sheet.medecine }}/3</span>
    </div>
    <!-- Fatigue -->
    <div class="resource-row">
      <q-icon name="mdi-sleep" color="orange-4" size="14px" />
      <q-linear-progress :value="sheet.fatigue / 10" color="orange-6" track-color="grey-9" rounded size="10px" class="flex-1" />
      <span class="res-label">{{ sheet.fatigue }}/10</span>
    </div>
    <!-- Radiation -->
    <div class="resource-row">
      <q-icon name="mdi-radioactive" :style="{ color: radiationColor(sheet.radiation) }" size="14px" />
      <q-linear-progress :value="sheet.radiation / 20" color="lime-6" track-color="grey-9" rounded size="10px" class="flex-1" />
      <span class="res-label">{{ sheet.radiation }}/20</span>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./sheet.scss"></style>

<style scoped lang="scss">
.compact-resources {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.resource-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.res-label {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 36px;
  text-align: right;
}
</style>
