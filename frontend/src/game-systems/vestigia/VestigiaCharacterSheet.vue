<script setup lang="ts">
import { computed, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { parseSheet, STAT_KEYS, STAT_LABELS, STAT_COVERS, statPool, type VestigiaSheet } from './types'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const sheet = computed(() => parseSheet(props.sheetData))
const pool  = computed(() => statPool(sheet.value))

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',        current: s.pvCurrent,        max: s.pvMax,        color: 'hp'      },
      { key: 'endurance', current: s.enduranceCurrent, max: s.enduranceMax, color: 'default' },
    ],
  })
}, { immediate: true })

function patch(fields: Partial<VestigiaSheet>) {
  emit('updated', JSON.stringify(fields))
}

function adjustPv(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
  patch({ pvCurrent: next })
}

function adjustEndurance(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.enduranceMax, sheet.value.enduranceCurrent + delta))
  patch({ enduranceCurrent: next })
}

// Pool d10 = 4 (base) + valeur stat
function poolFor(val: number) { return 4 + val }
</script>

<template>
  <div class="vestigia-sheet" :class="{ compact }">

    <!-- MODE COMPACT : barres seules -->
    <template v-if="compact">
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

    <!-- MODE FULL -->
    <template v-else>

      <!-- Ressources -->
      <div class="section resources-section">
        <div class="resource-block">
          <div class="resource-header">
            <q-icon name="mdi-heart" color="red-4" />
            <span class="resource-name">PV</span>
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
            <span class="resource-name">Endurance</span>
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

        <div v-if="sheet.resistance > 0" class="resource-block resist-block">
          <q-icon name="mdi-shield-half-full" color="blue-3" size="18px" />
          <span class="resist-label">Résistance</span>
          <q-badge color="blue-8" class="resist-val">{{ sheet.resistance }}</q-badge>
        </div>
      </div>

      <!-- Attributs -->
      <div class="section">
        <div class="section-title">
          Attributs
          <q-badge
            :color="pool.used > pool.total ? 'negative' : 'grey-8'"
            class="pool-badge"
          >{{ pool.used }} / {{ pool.total }} pts</q-badge>
        </div>
        <div class="stats-grid">
          <div v-for="key in STAT_KEYS" :key="key" class="stat-row">
            <div class="stat-info">
              <span class="stat-name">{{ STAT_LABELS[key] }}</span>
              <span class="stat-cover">{{ STAT_COVERS[key] }}</span>
            </div>
            <div class="stat-right">
              <span class="pool-hint">{{ poolFor(sheet[key]) }}d10</span>
              <div class="stat-pip-row">
                <div
                  v-for="n in 6" :key="n"
                  class="stat-pip"
                  :class="{ filled: n <= sheet[key] }"
                />
              </div>
              <span class="stat-val">{{ sheet[key] }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Affinité -->
      <div class="section affinity-section">
        <div class="section-title">Affinité</div>
        <div v-if="sheet.affinity" class="affinity-chip">
          <q-icon name="mdi-star-four-points" color="purple-4" size="16px" />
          {{ sheet.affinity }}
        </div>
        <div v-else class="affinity-empty">Aucune affinité (personnage non-surnaturel)</div>
      </div>

    </template>
  </div>
</template>

<style scoped lang="scss">
.vestigia-sheet {
  padding: 12px;
  color: #e0e0e0;
  font-family: inherit;
}

.section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #9e9e9e;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

// --- Ressources ---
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
  color: #bdbdbd;
}

.resource-controls {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 2px;
}

.resist-block {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.resist-label {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
}

.resist-val {
  font-size: 13px;
  font-weight: 700;
}

// --- Stats ---
.pool-badge {
  font-size: 10px;
}

.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(255,255,255,0.04);
}

.stat-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.stat-name {
  font-size: 13px;
  font-weight: 600;
}

.stat-cover {
  font-size: 10px;
  color: #757575;
}

.stat-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pool-hint {
  font-size: 11px;
  color: #9e9e9e;
  min-width: 34px;
  text-align: right;
}

.stat-pip-row {
  display: flex;
  gap: 3px;
}

.stat-pip {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.2);
  transition: background 0.15s;

  &.filled {
    background: #7c4dff;
    border-color: #b39ddb;
  }
}

.stat-val {
  font-size: 15px;
  font-weight: 700;
  min-width: 16px;
  text-align: center;
}

// --- Affinité ---
.affinity-section {
  margin-bottom: 4px;
}

.affinity-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(156, 39, 176, 0.15);
  border: 1px solid rgba(156, 39, 176, 0.4);
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 500;
  color: #ce93d8;
}

.affinity-empty {
  font-size: 12px;
  color: #616161;
  font-style: italic;
}

// --- Mode compact ---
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
  color: #9e9e9e;
  min-width: 40px;
  text-align: right;
}
</style>
