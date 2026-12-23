<script setup lang="ts">
import { injectSheet } from './sheetContext'

/** Gauges only (token bar, lists). */
const { sheet } = injectSheet()
</script>

<template>
  <div class="compact-resources">
    <div class="resource-row">
      <q-icon name="mdi-heart" color="red-4" size="14px" />
      <q-linear-progress
        :value="sheet.pvMax > 0 ? sheet.pvCurrent / sheet.pvMax : 0"
        color="red-6" track-color="grey-9" rounded size="10px" class="flex-1"
      />
      <span class="res-label">{{ sheet.pvCurrent }}/{{ sheet.pvMax }}</span>
    </div>
    <div class="resource-row">
      <q-icon name="mdi-lightning-bolt" color="amber-4" size="14px" />
      <q-linear-progress
        :value="sheet.enduranceMax > 0 ? sheet.enduranceCurrent / sheet.enduranceMax : 0"
        color="amber-6" track-color="grey-9" rounded size="10px" class="flex-1"
      />
      <span class="res-label">{{ sheet.enduranceCurrent }}/{{ sheet.enduranceMax }}</span>
    </div>
  </div>
</template>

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
.flex-1 { flex: 1; }
.res-label {
  font-size: 11px;
  color: var(--sh-ink-muted);
  min-width: 40px;
  text-align: right;
}
</style>
