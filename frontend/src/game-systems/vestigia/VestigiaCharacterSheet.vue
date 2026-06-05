<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { parseSheet, STAT_KEYS, STAT_LABELS, STAT_COVERS, statPool, type VestigiaSheet, type StatKey } from './types'
import { ChatStore } from 'src/stores/chat'
import { api } from 'src/boot/axios'

const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const chatStore = ChatStore()

const sheet = computed(() => parseSheet(props.sheetData))
const pool  = computed(() => statPool(sheet.value))

// Affinité locale pendant édition (évite spam patch à chaque keystroke)
const affinityDraft = ref<string>('')
watch(() => sheet.value.affinity, (v) => { affinityDraft.value = v ?? '' }, { immediate: true })

watch(sheet, (s) => {
  emit('summary', {
    resources: [
      { key: 'hp',        current: s.pvCurrent,        max: s.pvMax,        color: 'hp'      },
      { key: 'endurance', current: s.enduranceCurrent, max: s.enduranceMax, color: 'default' },
    ],
  })
}, { immediate: true })

async function patch(fields: Partial<VestigiaSheet>) {
  try {
    const res = await api.put<{ sheetData: string }>(`/character/${props.characterId}/sheet`, fields)
    if (res.data.sheetData) emit('updated', res.data.sheetData)
  } catch (e) { console.error('Erreur mise à jour fiche Vestigia', e) }
}

async function adjustPv(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.pvMax, sheet.value.pvCurrent + delta))
  await patch({ pvCurrent: next })
}

async function adjustEndurance(delta: number) {
  const next = Math.max(0, Math.min(sheet.value.enduranceMax, sheet.value.enduranceCurrent + delta))
  await patch({ enduranceCurrent: next })
}

const inProgressionMode = computed(() => pool.value.used >= pool.value.total)

async function adjustStat(key: StatKey, delta: number) {
  const cur = sheet.value[key]
  if (delta > 0) {
    if (!inProgressionMode.value) {
      // création : pool + cap 2
      if (pool.value.used >= pool.value.total || cur >= 2) return
    }
    // progression : pas de cap, pas de pool
  } else {
    if (cur <= 0) return
  }
  await patch({ [key]: cur + delta })
}

function canIncrease(key: StatKey) {
  if (inProgressionMode.value) return true
  return pool.value.used < pool.value.total && sheet.value[key] < 2
}

function canDecrease(key: StatKey) {
  return sheet.value[key] > 0
}

async function adjustPool(delta: number) {
  const next = Math.max(0, sheet.value.statPool + delta)
  await patch({ statPool: next })
}

async function adjustResistance(delta: number) {
  const next = Math.max(0, sheet.value.resistance + delta)
  await patch({ resistance: next })
}

async function commitAffinity() {
  const val = affinityDraft.value.trim() || null
  if (val !== sheet.value.affinity) await patch({ affinity: val })
}

// Pool d10 = 4 (base) + valeur stat
function poolFor(val: number) { return 4 + val }

async function rollStat(key: StatKey) {
  if (!props.campaignId) return
  const n = poolFor(sheet.value[key])
  const label = STAT_LABELS[key]
  await chatStore.sendMessage(`/r ${n}d10 [${label}]`, props.campaignId, String(props.authorId))
}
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

      </div>

      <!-- Attributs -->
      <div class="section">
        <div class="section-title">
          Attributs
          <!-- Mode progression : badge + pool éditable -->
          <template v-if="canEdit && inProgressionMode">
            <q-badge color="purple-9" class="pool-badge">
              <q-icon name="mdi-arrow-up-bold" size="10px" /> Progression libre
            </q-badge>
            <div class="pool-edit-row">
              <span class="pool-edit-label">Pool création</span>
              <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                :disable="sheet.statPool <= 0" @click.stop="adjustPool(-1)" />
              <span class="pool-edit-val">{{ sheet.statPool }}</span>
              <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
                @click.stop="adjustPool(+1)" />
            </div>
          </template>
          <!-- Mode création : pts restants + pool éditable -->
          <template v-else-if="canEdit">
            <q-badge
              :color="pool.used > pool.total ? 'negative' : 'grey-8'"
              class="pool-badge"
            >{{ pool.total - pool.used }} pts restants</q-badge>
            <div class="pool-edit-row">
              <span class="pool-edit-label">Pool</span>
              <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
                :disable="sheet.statPool <= pool.used" @click.stop="adjustPool(-1)" />
              <span class="pool-edit-val">{{ sheet.statPool }}</span>
              <q-btn flat round dense icon="mdi-plus" size="xs" color="grey-5"
                @click.stop="adjustPool(+1)" />
            </div>
          </template>
          <!-- Mode lecture -->
          <q-badge
            v-else
            :color="pool.used > pool.total ? 'negative' : pool.used === pool.total ? 'green-9' : 'grey-8'"
            class="pool-badge"
          >{{ pool.total - pool.used }} pts restants</q-badge>
        </div>
        <div class="stats-grid">
          <div
            v-for="key in STAT_KEYS" :key="key"
            class="stat-row"
            :class="{ 'cursor-pointer': !!campaignId }"
            @click="campaignId ? rollStat(key) : undefined"
          >
            <div class="stat-info">
              <div class="stat-name-row">
                <span class="stat-name">{{ STAT_LABELS[key] }}</span>
                <q-icon v-if="!!campaignId" name="mdi-dice-multiple" size="12px" class="roll-hint" />
                <q-tooltip v-if="!!campaignId">Lancer {{ poolFor(sheet[key]) }}d10</q-tooltip>
              </div>
              <span class="stat-cover">{{ STAT_COVERS[key] }}</span>
            </div>
            <div class="stat-right">
              <span class="pool-hint">{{ poolFor(sheet[key]) }}d10</span>

              <!-- Mode édition -->
              <template v-if="canEdit">
                <q-btn
                  flat round dense icon="mdi-minus" size="xs" color="grey-5"
                  :disable="!canDecrease(key)"
                  @click.stop="adjustStat(key, -1)"
                />
                <div class="stat-pip-row" @click.stop>
                  <div
                    v-for="n in 6" :key="n"
                    class="stat-pip"
                    :class="{ filled: n <= sheet[key], possible: canEdit && n === sheet[key] + 1 && canIncrease(key) }"
                    @click="canEdit && n > sheet[key] ? adjustStat(key, n - sheet[key]) : canEdit && n <= sheet[key] ? adjustStat(key, n - sheet[key]) : null"
                  />
                </div>
                <q-btn
                  flat round dense icon="mdi-plus" size="xs" color="purple-4"
                  :disable="!canIncrease(key)"
                  @click.stop="adjustStat(key, +1)"
                />
              </template>

              <!-- Mode lecture -->
              <template v-else>
                <div class="stat-pip-row">
                  <div
                    v-for="n in 6" :key="n"
                    class="stat-pip"
                    :class="{ filled: n <= sheet[key] }"
                  />
                </div>
              </template>

              <span class="stat-val">{{ sheet[key] }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Affinité -->
      <div class="section affinity-section">
        <div class="section-title">Affinité</div>
        <q-input
          v-if="canEdit"
          v-model="affinityDraft"
          dense outlined dark
          placeholder="Ex : Feu, Ombres, Télépathie…"
          class="affinity-input"
          @blur="commitAffinity"
          @keyup.enter="commitAffinity"
        />
        <template v-else>
          <div v-if="sheet.affinity" class="affinity-chip">
            <q-icon name="mdi-star-four-points" color="purple-4" size="16px" />
            {{ sheet.affinity }}
          </div>
          <div v-else class="affinity-empty">Aucune affinité (personnage non-surnaturel)</div>
        </template>
      </div>

      <!-- Résistance (toujours visible en mode edit) -->
      <div v-if="canEdit || sheet.resistance > 0" class="section resist-section">
        <div class="section-title">Résistance</div>
        <div class="resist-row">
          <q-icon name="mdi-shield-half-full" color="blue-3" size="18px" />
          <span class="resist-desc">Armure / pouvoir</span>
          <template v-if="canEdit">
            <q-btn flat round dense icon="mdi-minus" size="xs" color="grey-5"
              :disable="sheet.resistance <= 0" @click="adjustResistance(-1)" />
            <span class="resist-val-edit">{{ sheet.resistance }}</span>
            <q-btn flat round dense icon="mdi-plus" size="xs" color="blue-4"
              @click="adjustResistance(+1)" />
          </template>
          <q-badge v-else color="blue-8" class="resist-val">{{ sheet.resistance }}</q-badge>
        </div>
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

.resist-val {
  font-size: 13px;
  font-weight: 700;
}

// --- Stats ---
.pool-badge {
  font-size: 10px;
}

.pool-edit-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.pool-edit-label {
  font-size: 10px;
  color: #616161;
  margin-right: 2px;
}

.pool-edit-val {
  font-size: 12px;
  font-weight: 700;
  min-width: 18px;
  text-align: center;
  color: #9e9e9e;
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
  color: #616161;
  opacity: 0.6;
  transition: opacity 0.15s;
}

.stat-row:hover .roll-hint {
  opacity: 1;
  color: #9575cd;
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
  cursor: default;

  &.filled {
    background: #7c4dff;
    border-color: #b39ddb;
  }

  &.possible {
    border-color: rgba(124, 77, 255, 0.5);
    background: rgba(124, 77, 255, 0.15);
    cursor: pointer;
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

.affinity-input {
  font-size: 13px;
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

// --- Résistance éditable ---
.resist-section {
  margin-bottom: 4px;
}

.resist-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.resist-desc {
  flex: 1;
  font-size: 13px;
  color: #9e9e9e;
}

.resist-val-edit {
  font-size: 15px;
  font-weight: 700;
  min-width: 20px;
  text-align: center;
  color: #90caf9;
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
